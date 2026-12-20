import { Router } from 'express';
import { prisma } from '@agentsphere/database';
import { AppError } from '@agentsphere/shared';
import { createWorkflowSchema } from '@agentsphere/validation';
import { authenticate, requirePermission } from '../middleware/auth';

const router = Router();
router.use(authenticate);

router.get('/', requirePermission('workflows:read'), async (req, res, next) => {
  try {
    const workflows = await prisma.workflow.findMany({
      where: { tenantId: req.auth!.tenantId },
      include: { versions: { include: { steps: { orderBy: { stepOrder: 'asc' } } }, orderBy: { version: 'desc' }, take: 1 } },
    });
    res.json({ success: true, data: workflows });
  } catch (err) {
    next(err);
  }
});

router.post('/', requirePermission('workflows:write'), async (req, res, next) => {
  try {
    const data = createWorkflowSchema.parse(req.body);
    const wf = await prisma.$transaction(async (tx) => {
      const created = await tx.workflow.create({
        data: { tenantId: req.auth!.tenantId, name: data.name, description: data.description },
      });
      const ver = await tx.workflowVersion.create({
        data: { workflowId: created.id, version: 1, isPublished: true },
      });
      await tx.workflowStep.createMany({
        data: data.steps.map((s, idx) => ({
          workflowVersionId: ver.id,
          stepOrder: idx + 1,
          name: s.name,
          stepType: s.stepType,
          config: s.config as any,
        })),
      });
      return tx.workflow.update({
        where: { id: created.id },
        data: { activeVersionId: ver.id },
        include: { versions: { include: { steps: true } } },
      });
    });
    res.status(201).json({ success: true, data: wf });
  } catch (err) {
    next(err);
  }
});

export default router;
