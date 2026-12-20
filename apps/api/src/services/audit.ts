import { prisma } from '@agentsphere/database';

export async function recordAuditLog(params: {
  tenantId?: string;
  userId?: string;
  action: string;
  resource: string;
  resourceId?: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        tenantId: params.tenantId,
        userId: params.userId,
        action: params.action,
        resource: params.resource,
        resourceId: params.resourceId,
        metadata: (params.metadata || {}) as any,
        ipAddress: params.ipAddress,
      },
    });
  } catch (err) {
    console.error('Failed to record audit log:', err);
  }
}
