import { Router } from 'express';
import crypto from 'crypto';
import { prisma, Role, PlanTier } from '@agentsphere/database';
import { AppError } from '@agentsphere/shared';
import { loginSchema, registerSchema } from '@agentsphere/validation';
import { hashPassword, verifyPassword } from '../utils/crypto';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/jwt';
import { authenticate } from '../middleware/auth';
import { recordAuditLog } from '../services/audit';

const router = Router();

router.post('/register', async (req, res, next) => {
  try {
    const data = registerSchema.parse(req.body);
    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) throw new AppError(409, 'EMAIL_EXISTS', 'Email is already registered');

    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: data.email,
          name: data.name,
          passwordHash: hashPassword(data.password),
        },
      });

      const orgName = data.organizationName || `${data.name}'s Organization`;
      const slug = orgName.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + crypto.randomBytes(2).toString('hex');
      const tenant = await tx.tenant.create({
        data: { name: orgName, slug },
      });

      await tx.membership.create({
        data: { userId: user.id, tenantId: tenant.id, role: Role.ORGANIZATION_OWNER },
      });

      const nextMonth = new Date();
      nextMonth.setMonth(nextMonth.getMonth() + 1);
      await tx.subscription.create({
        data: { tenantId: tenant.id, plan: PlanTier.STARTER, monthlyPriceUsd: 49, currentPeriodEnd: nextMonth },
      });
      await tx.usageQuota.create({
        data: { tenantId: tenant.id, monthlyTokenLimit: 500000, monthlySpendCapUsd: 50 },
      });

      return { user, tenant };
    });

    const sessionId = crypto.randomUUID();
    const refreshToken = signRefreshToken(result.user.id, sessionId);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await prisma.session.create({
      data: { id: sessionId, userId: result.user.id, refreshToken, expiresAt },
    });

    const accessToken = signAccessToken({
      userId: result.user.id,
      email: result.user.email,
      tenantId: result.tenant.id,
      role: 'ORGANIZATION_OWNER',
    });

    res.status(201).json({
      success: true,
      data: {
        accessToken,
        refreshToken,
        user: { id: result.user.id, email: result.user.email, name: result.user.name },
        tenant: { id: result.tenant.id, name: result.tenant.name, role: 'ORGANIZATION_OWNER' },
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const data = loginSchema.parse(req.body);
    const user = await prisma.user.findUnique({
      where: { email: data.email },
      include: { memberships: { include: { tenant: true } } },
    });

    if (!user || !verifyPassword(data.password, user.passwordHash)) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }
    if (!user.isActive || user.memberships.length === 0) {
      throw new AppError(403, 'ACCOUNT_INACTIVE', 'Account is inactive or has no organization');
    }

    const primary = user.memberships[0];
    const sessionId = crypto.randomUUID();
    const refreshToken = signRefreshToken(user.id, sessionId);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await prisma.session.create({
      data: {
        id: sessionId,
        userId: user.id,
        refreshToken,
        expiresAt,
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
      },
    });

    const accessToken = signAccessToken({
      userId: user.id,
      email: user.email,
      tenantId: primary.tenantId,
      role: primary.role,
    });

    await recordAuditLog({
      tenantId: primary.tenantId,
      userId: user.id,
      action: 'USER_LOGIN',
      resource: 'Session',
      resourceId: sessionId,
      ipAddress: req.ip,
    });

    res.json({
      success: true,
      data: {
        accessToken,
        refreshToken,
        user: { id: user.id, email: user.email, name: user.name },
        tenant: { id: primary.tenantId, name: primary.tenant.name, role: primary.role },
        memberships: user.memberships.map((m) => ({
          tenantId: m.tenantId,
          tenantName: m.tenant.name,
          role: m.role,
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/refresh', async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) throw new AppError(400, 'MISSING_TOKEN', 'Refresh token is required');

    const payload = verifyRefreshToken(refreshToken);
    const session = await prisma.session.findUnique({ where: { id: payload.sessionId } });
    if (!session || session.revokedAt || session.expiresAt < new Date()) {
      throw new AppError(401, 'SESSION_REVOKED', 'Session has been revoked or expired');
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      include: { memberships: true },
    });
    if (!user || user.memberships.length === 0) throw new AppError(401, 'UNAUTHORIZED', 'User not found');

    const primary = user.memberships[0];
    const newAccessToken = signAccessToken({
      userId: user.id,
      email: user.email,
      tenantId: primary.tenantId,
      role: primary.role,
    });

    res.json({ success: true, data: { accessToken: newAccessToken } });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', authenticate, async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    if (refreshToken) {
      await prisma.session.updateMany({
        where: { refreshToken, userId: req.auth!.userId },
        data: { revokedAt: new Date() },
      });
    }
    res.json({ success: true, data: { message: 'Logged out successfully' } });
  } catch (err) {
    next(err);
  }
});

router.get('/me', authenticate, async (req, res, next) => {
  try {
    if (!req.auth?.userId) throw new AppError(401, 'UNAUTHORIZED', 'User session required');
    const user = await prisma.user.findUnique({
      where: { id: req.auth.userId },
      select: {
        id: true,
        email: true,
        name: true,
        memberships: { include: { tenant: { select: { id: true, name: true, slug: true } } } },
      },
    });
    res.json({ success: true, data: { ...user, activeTenantId: req.auth.tenantId, activeRole: req.auth.role } });
  } catch (err) {
    next(err);
  }
});

export default router;
