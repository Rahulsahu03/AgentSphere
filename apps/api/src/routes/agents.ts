import { Router } from 'express';
import { prisma } from '@agentsphere/database';
import { AppError } from '@agentsphere/shared';
import { createAgentSchema } from '@agentsphere/validation';
import { authenticate, requirePermission } from '../middleware/auth';
import { recordAuditLog } from '../services/audit';

const router = Router();
router.use(authenticate);

router.get('/', requirePermission('agents:read'), async (req, res, next) => {
  try {
    const agents = await prisma.agent.findMany({
      where: { tenantId: req.auth!.tenantId, isArchived: false },
      include: { versions: { orderBy: { version: 'desc' }, take: 1 } },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: agents });
  } catch (err) {
    next(err);
  }
});

router.post('/', requirePermission('agents:write'), async (req, res, next) => {
  try {
    const data = createAgentSchema.parse(req.body);
    const tenantId = req.auth!.tenantId;

    const agent = await prisma.$transaction(async (tx) => {
      const created = await tx.agent.create({
        data: { tenantId, name: data.name, description: data.description },
      });
      const ver = await tx.agentVersion.create({
        data: {
          agentId: created.id,
          version: 1,
          systemInstructions: data.systemInstructions,
          model: data.model,
          provider: data.provider,
          temperature: data.temperature,
          maxTokens: data.maxTokens,
          maxSteps: data.maxSteps,
          costLimitUsd: data.costLimitUsd,
          requiresApproval: data.requiresApproval,
          allowedTools: data.allowedTools,
          knowledgeSourceIds: data.knowledgeSourceIds,
          isPublished: true,
        },
      });
      return tx.agent.update({
        where: { id: created.id },
        data: { activeVersionId: ver.id },
        include: { versions: true },
      });
    });

    await recordAuditLog({
      tenantId,
      userId: req.auth!.userId,
      action: 'AGENT_CREATED',
      resource: 'Agent',
      resourceId: agent.id,
      metadata: { name: agent.name },
    });

    res.status(201).json({ success: true, data: agent });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', requirePermission('agents:read'), async (req, res, next) => {
  try {
    const agent = await prisma.agent.findFirst({
      where: { id: String(req.params.id), tenantId: req.auth!.tenantId },
      include: { versions: { orderBy: { version: 'desc' } } },
    });
    if (!agent) throw new AppError(404, 'NOT_FOUND', 'Agent not found');
    res.json({ success: true, data: agent });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requirePermission('agents:write'), async (req, res, next) => {
  try {
    const existing = await prisma.agent.findFirst({
      where: { id: String(req.params.id), tenantId: req.auth!.tenantId },
    });
    if (!existing) throw new AppError(404, 'NOT_FOUND', 'Agent not found');

    await prisma.agent.update({
      where: { id: existing.id },
      data: { isArchived: true },
    });

    await recordAuditLog({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      action: 'AGENT_ARCHIVED',
      resource: 'Agent',
      resourceId: existing.id,
    });

    res.json({ success: true, data: { archived: true } });
  } catch (err) {
    next(err);
  }
});

export default router;
