import { Router } from 'express';
import { prisma, ExecutionStatus } from '@agentsphere/database';
import { AppError } from '@agentsphere/shared';
import { executeAgentSchema } from '@agentsphere/validation';
import { authenticate, requirePermission } from '../middleware/auth';
import { runAgentExecution } from '../services/orchestrator';

const router = Router();
router.use(authenticate);

router.get('/', requirePermission('executions:read'), async (req, res, next) => {
  try {
    const status = req.query.status as ExecutionStatus | undefined;
    const executions = await prisma.execution.findMany({
      where: {
        tenantId: req.auth!.tenantId,
        ...(status ? { status } : {}),
      },
      include: {
        agent: { select: { name: true } },
        steps: { orderBy: { stepNumber: 'asc' } },
        approvals: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    res.json({ success: true, data: executions });
  } catch (err) {
    next(err);
  }
});

router.post('/', requirePermission('executions:run'), async (req, res, next) => {
  try {
    const data = executeAgentSchema.parse(req.body);
    if (!data.agentId) throw new AppError(400, 'VALIDATION_ERROR', 'agentId is required');

    const execution = await runAgentExecution({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      agentId: data.agentId,
      input: data.input,
      idempotencyKey: data.idempotencyKey,
    });

    res.status(201).json({ success: true, data: execution });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/cancel', requirePermission('executions:run'), async (req, res, next) => {
  try {
    const exec = await prisma.execution.findFirst({
      where: { id: String(req.params.id), tenantId: req.auth!.tenantId },
    });
    if (!exec) throw new AppError(404, 'NOT_FOUND', 'Execution not found');
    if (['COMPLETED', 'FAILED', 'CANCELLED'].includes(exec.status)) {
      throw new AppError(400, 'INVALID_STATE', `Cannot cancel execution in ${exec.status} state`);
    }

    const updated = await prisma.execution.update({
      where: { id: exec.id },
      data: { status: ExecutionStatus.CANCELLED, completedAt: new Date() },
    });
    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

export default router;
