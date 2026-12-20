import { Request, Response, NextFunction } from 'express';
import { AppError } from '@agentsphere/shared';

const requests = new Map<string, { count: number; resetAt: number }>();

export function rateLimiter(maxRequests = 120, windowMs = 60000) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const key = req.auth?.tenantId || req.ip || 'anonymous';
    const now = Date.now();
    const record = requests.get(key);

    if (!record || record.resetAt < now) {
      requests.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    if (record.count >= maxRequests) {
      return next(new AppError(429, 'RATE_LIMIT_EXCEEDED', 'Too many requests, please try again later'));
    }

    record.count += 1;
    next();
  };
}
