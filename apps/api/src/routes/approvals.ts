import { Router } from 'express';
import { prisma, ApprovalStatus, ExecutionStatus } from '@agentsphere/database';
import { AppError } from '@agentsphere/shared';
import { approvalDecisionSchema } from '@agentsphere/validation';
import { authenticate, requirePermission } from '../middleware/auth';
import { recordAuditLog } from '../services/audit';

const router = Router();
router.use(authenticate);

router.get('/', requirePermission('executions:read'), async (req, res, next) => {
  try {
    const approvals = await prisma.approval.findMany({
      where: { tenantId: req.auth!.tenantId },
      include: { execution: { include: { agent: { select: { name: true } } } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: approvals });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/decide', requirePermission('approvals:decide'), async (req, res, next) => {
  try {
    const data = approvalDecisionSchema.parse(req.body);
    const approval = await prisma.approval.findFirst({
      where: { id: String(req.params.id), tenantId: req.auth!.tenantId },
    });
    if (!approval) throw new AppError(404, 'NOT_FOUND', 'Approval not found');
    if (approval.status !== ApprovalStatus.PENDING) {
      throw new AppError(400, 'ALREADY_DECIDED', 'Approval has already been decided');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const app = await tx.approval.update({
        where: { id: approval.id },
        data: {
          status: data.decision === 'APPROVED' ? ApprovalStatus.APPROVED : ApprovalStatus.REJECTED,
          decidedById: req.auth!.userId,
          comment: data.comment,
          decidedAt: new Date(),
        },
      });

      await tx.execution.update({
        where: { id: approval.executionId },
        data: {
          status: data.decision === 'APPROVED' ? ExecutionStatus.COMPLETED : ExecutionStatus.CANCELLED,
          output: data.decision === 'APPROVED'
            ? { response: 'Approved by human operator and completed.' }
            : { response: 'Rejected by human operator.' },
          completedAt: new Date(),
        },
      });

      return app;
    });

    await recordAuditLog({
      tenantId: req.auth!.tenantId,
      userId: req.auth!.userId,
      action: `APPROVAL_${data.decision}`,
      resource: 'Approval',
      resourceId: approval.id,
      metadata: { executionId: approval.executionId, comment: data.comment },
    });

    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

export default router;
