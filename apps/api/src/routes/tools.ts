import { Router } from 'express';
import { prisma } from '@agentsphere/database';
import { AppError } from '@agentsphere/shared';
import { createToolSchema } from '@agentsphere/validation';
import { authenticate, requirePermission } from '../middleware/auth';
import { validateExternalUrl } from '../utils/security';
import { recordAuditLog } from '../services/audit';

const router = Router();
router.use(authenticate);

router.get('/', requirePermission('tools:read'), async (req, res, next) => {
  try {
    const tools = await prisma.tool.findMany({
      where: { tenantId: req.auth!.tenantId },
      include: { versions: { orderBy: { version: 'desc' }, take: 1 }, permissions: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: tools });
  } catch (err) {
    next(err);
  }
});

router.post('/', requirePermission('tools:write'), async (req, res, next) => {
  try {
    const data = createToolSchema.parse(req.body);
    if (data.endpointUrl) {
      const check = validateExternalUrl(data.endpointUrl);
      if (!check.safe) throw new AppError(400, 'SSRF_BLOCKED', check.reason || 'Unsafe endpoint URL');
    }

    const tool = await prisma.$transaction(async (tx) => {
      const t = await tx.tool.create({
        data: {
          tenantId: req.auth!.tenantId,
          name: data.name,
          description: data.description,
          endpointUrl: data.endpointUrl,
          requiresApproval: data.requiresApproval,
          timeoutMs: data.timeoutMs,
          maxRetries: data.maxRetries,
        },
      });
      await tx.toolVersion.create({
        data: {
          toolId: t.id,
          version: 1,
          inputSchema: data.inputSchema as any,
          outputSchema: data.outputSchema as any,
        },
      });
      return t;
    });

    await recordAuditLog({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      action: 'TOOL_REGISTERED',
      resource: 'Tool',
      resourceId: tool.id,
      metadata: { name: tool.name },
    });

    res.status(201).json({ success: true, data: tool });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/toggle', requirePermission('tools:write'), async (req, res, next) => {
  try {
    const tool = await prisma.tool.findFirst({
      where: { id: String(req.params.id), tenantId: req.auth!.tenantId },
    });
    if (!tool) throw new AppError(404, 'NOT_FOUND', 'Tool not found');

    const updated = await prisma.tool.update({
      where: { id: tool.id },
      data: { isEnabled: !tool.isEnabled },
    });
    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

export default router;
