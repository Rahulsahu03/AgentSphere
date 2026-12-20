import { Router } from 'express';
import { prisma } from '@agentsphere/database';
import { authenticate, requirePermission } from '../middleware/auth';
import { encryptSecret } from '../utils/crypto';

const router = Router();
router.use(authenticate);

router.get('/usage', requirePermission('executions:read'), async (req, res, next) => {
  try {
    const tenantId = req.auth!.tenantId;
    const [quota, subscription, records] = await Promise.all([
      prisma.usageQuota.findUnique({ where: { tenantId } }),
      prisma.subscription.findUnique({ where: { tenantId } }),
      prisma.usageRecord.findMany({ where: { tenantId }, orderBy: { createdAt: 'desc' }, take: 50 }),
    ]);
    res.json({ success: true, data: { quota, subscription, records } });
  } catch (err) {
    next(err);
  }
});

router.get('/providers', requirePermission('executions:read'), async (_req, res, next) => {
  try {
    const providers = await prisma.provider.findMany({ orderBy: { name: 'asc' } });
    res.json({ success: true, data: providers });
  } catch (err) {
    next(err);
  }
});

router.post('/providers/:id/credentials', requirePermission('tenant:update'), async (req, res, next) => {
  try {
    const { apiKey } = req.body;
    const encryptedKey = encryptSecret(apiKey);
    const cred = await prisma.providerCredential.upsert({
      where: { tenantId_providerId: { tenantId: req.auth!.tenantId, providerId: String(req.params.id) } },
      update: { encryptedKey },
      create: { tenantId: req.auth!.tenantId, providerId: String(req.params.id), encryptedKey },
    });
    res.json({ success: true, data: { id: cred.id, configured: true } });
  } catch (err) {
    next(err);
  }
});

router.get('/audit-logs', requirePermission('audit:read'), async (req, res, next) => {
  try {
    const logs = await prisma.auditLog.findMany({
      where: { tenantId: req.auth!.tenantId },
      include: { user: { select: { email: true, name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    res.json({ success: true, data: logs });
  } catch (err) {
    next(err);
  }
});

router.get('/incidents', requirePermission('executions:read'), async (req, res, next) => {
  try {
    const incidents = await prisma.incident.findMany({
      where: { OR: [{ tenantId: req.auth!.tenantId }, { tenantId: null }] },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: incidents });
  } catch (err) {
    next(err);
  }
});

router.get('/tenants', requirePermission('platform:manage'), async (_req, res, next) => {
  try {
    const tenants = await prisma.tenant.findMany({
      include: { subscription: true, usageQuota: true, _count: { select: { memberships: true, agents: true } } },
    });
    res.json({ success: true, data: tenants });
  } catch (err) {
    next(err);
  }
});

export default router;
