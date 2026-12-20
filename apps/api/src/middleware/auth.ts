import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { AppError, hasPermission, Role } from '@agentsphere/shared';
import { verifyAccessToken } from '../utils/jwt';
import { prisma } from '@agentsphere/database';
import { hashApiKey } from '../utils/crypto';

export interface AuthContext {
  userId?: string;
  email?: string;
  tenantId: string;
  role: Role;
  isApiKey?: boolean;
  scopes?: string[];
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
      requestId: string;
    }
  }
}

export function requestIdMiddleware(req: Request, res: Response, next: NextFunction) {
  const reqId = (req.headers['x-request-id'] as string) || crypto.randomUUID();
  req.requestId = reqId;
  res.setHeader('x-request-id', reqId);
  next();
}

export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  try {
    const apiKeyHeader = req.headers['x-api-key'] as string | undefined;
    if (apiKeyHeader) {
      const keyHash = hashApiKey(apiKeyHeader);
      const apiKey = await prisma.aPIKey.findUnique({ where: { keyHash } });
      if (!apiKey || apiKey.revokedAt || (apiKey.expiresAt && apiKey.expiresAt < new Date())) {
        return next(new AppError(401, 'INVALID_API_KEY', 'Invalid or expired API key'));
      }
      await prisma.aPIKey.update({ where: { id: apiKey.id }, data: { lastUsedAt: new Date() } });
      req.auth = {
        tenantId: apiKey.tenantId,
        role: 'AI_BUILDER',
        isApiKey: true,
        scopes: apiKey.scopes,
      };
      return next();
    }

    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Missing or invalid Authorization header'));
    }

    const token = authHeader.slice(7);
    const payload = verifyAccessToken(token);
    req.auth = {
      userId: payload.userId,
      email: payload.email,
      tenantId: payload.tenantId,
      role: payload.role,
    };
    next();
  } catch {
    next(new AppError(401, 'UNAUTHORIZED', 'Invalid or expired access token'));
  }
}

export function requirePermission(permission: string) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
    }
    if (req.auth.isApiKey) {
      if (!req.auth.scopes?.includes(permission) && !req.auth.scopes?.includes('*')) {
        return next(new AppError(403, 'FORBIDDEN', `API key lacks required scope: ${permission}`));
      }
      return next();
    }
    if (!hasPermission(req.auth.role, permission)) {
      return next(new AppError(403, 'FORBIDDEN', `Role ${req.auth.role} lacks permission: ${permission}`));
    }
    next();
  };
}
