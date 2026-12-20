import { Router } from 'express';
import { prisma } from '@agentsphere/database';
import { AppError } from '@agentsphere/shared';
import { createPromptSchema } from '@agentsphere/validation';
import { authenticate, requirePermission } from '../middleware/auth';
import { recordAuditLog } from '../services/audit';

const router = Router();
router.use(authenticate);

router.get('/', requirePermission('prompts:read'), async (req, res, next) => {
  try {
    const prompts = await prisma.prompt.findMany({
      where: { tenantId: req.auth!.tenantId },
      include: { versions: { orderBy: { version: 'desc' } } },
      orderBy: { updatedAt: 'desc' },
    });
    res.json({ success: true, data: prompts });
  } catch (err) {
    next(err);
  }
});

router.post('/', requirePermission('prompts:write'), async (req, res, next) => {
  try {
    const data = createPromptSchema.parse(req.body);
    const tenantId = req.auth!.tenantId;

    const prompt = await prisma.$transaction(async (tx) => {
      const p = await tx.prompt.create({
        data: { tenantId, name: data.name, description: data.description },
      });
      const v = await tx.promptVersion.create({
        data: {
          promptId: p.id,
          version: 1,
          template: data.template,
          variables: data.variables,
          status: 'PUBLISHED',
          changelog: data.changelog || 'Initial version',
        },
      });
      return tx.prompt.update({
        where: { id: p.id },
        data: { activeVersionId: v.id },
        include: { versions: true },
      });
    });

    await recordAuditLog({
      tenantId,
      userId: req.auth!.userId,
      action: 'PROMPT_CREATED',
      resource: 'Prompt',
      resourceId: prompt.id,
    });

    res.status(201).json({ success: true, data: prompt });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/versions', requirePermission('prompts:write'), async (req, res, next) => {
  try {
    const prompt = await prisma.prompt.findFirst({
      where: { id: String(req.params.id), tenantId: req.auth!.tenantId },
      include: { versions: { orderBy: { version: 'desc' }, take: 1 } },
    });
    if (!prompt) throw new AppError(404, 'NOT_FOUND', 'Prompt not found');

    const nextVer = ((prompt as any).versions?.[0]?.version || 0) + 1;
    const version = await prisma.promptVersion.create({
      data: {
        promptId: prompt.id,
        version: nextVer,
        template: req.body.template,
        variables: req.body.variables || [],
        status: req.body.publish ? 'PUBLISHED' : 'DRAFT',
        changelog: req.body.changelog || `Version ${nextVer}`,
      },
    });

    if (req.body.publish) {
      await prisma.prompt.update({ where: { id: prompt.id }, data: { activeVersionId: version.id } });
    }

    res.status(201).json({ success: true, data: version });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/rollback/:versionId', requirePermission('prompts:write'), async (req, res, next) => {
  try {
    const prompt = await prisma.prompt.findFirst({
      where: { id: String(req.params.id), tenantId: req.auth!.tenantId },
    });
    if (!prompt) throw new AppError(404, 'NOT_FOUND', 'Prompt not found');

    const target = await prisma.promptVersion.findFirst({
      where: { id: String(req.params.versionId), promptId: prompt.id },
    });
    if (!target) throw new AppError(404, 'NOT_FOUND', 'Target version not found');

    await prisma.prompt.update({
      where: { id: prompt.id },
      data: { activeVersionId: target.id },
    });

    await recordAuditLog({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      action: 'PROMPT_ROLLED_BACK',
      resource: 'Prompt',
      resourceId: prompt.id,
      metadata: { targetVersion: target.version },
    });

    res.json({ success: true, data: { activeVersionId: target.id, version: target.version } });
  } catch (err) {
    next(err);
  }
});

export default router;
