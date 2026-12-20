import type { NextFunction, Request, Response } from 'express';
import { getDb, toBool } from '../db/index.js';
import { hashSessionToken } from '../utils/security.js';

export type UserRole = 'worker' | 'employer' | 'both';

export interface AuthUser {
  id: number;
  fullName: string;
  phoneNumber: string;
  email: string | null;
  role: UserRole;
  preferredLanguage: 'en' | 'kn';
  isDemo: boolean;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      sessionTokenHash?: string;
    }
  }
}

export const SESSION_COOKIE_NAME = 'wc_session';

export function extractSessionToken(req: Request): string | null {
  const cookieToken = req.cookies?.[SESSION_COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.length > 0) {
    return cookieToken;
  }
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token.length > 0) return token;
  }
  return null;
}

export async function attachSessionUser(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const token = extractSessionToken(req);
    if (!token) {
      next();
      return;
    }

    const tokenHash = hashSessionToken(token);
    const db = getDb();
    const row = await db.queryOne<{
      user_id: number;
      expires_at: string;
      full_name: string;
      phone_number: string;
      email: string | null;
      role: UserRole;
      preferred_language: 'en' | 'kn';
      is_demo: number | boolean;
    }>(
      `SELECT s.user_id, s.expires_at, u.full_name, u.phone_number, u.email, u.role, u.preferred_language, u.is_demo
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = $1`,
      [tokenHash]
    );

    if (!row) {
      next();
      return;
    }

    const expiresAt = new Date(row.expires_at).getTime();
    if (Number.isNaN(expiresAt) || expiresAt < Date.now()) {
      await db.execute('DELETE FROM sessions WHERE token_hash = $1', [tokenHash]);
      next();
      return;
    }

    req.sessionTokenHash = tokenHash;
    req.user = {
      id: Number(row.user_id),
      fullName: row.full_name,
      phoneNumber: row.phone_number,
      email: row.email,
      role: row.role,
      preferredLanguage: row.preferred_language,
      isDemo: toBool(row.is_demo),
    };
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required. Please log in.' });
    return;
  }
  next();
}

export function hasWorkerRole(user: AuthUser): boolean {
  return user.role === 'worker' || user.role === 'both';
}

export function hasEmployerRole(user: AuthUser): boolean {
  return user.role === 'employer' || user.role === 'both';
}

export function requireWorker(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (!hasWorkerRole(req.user)) {
    res.status(403).json({
      error: 'Worker access required. Employer-only accounts cannot apply for jobs unless a worker profile is explicitly activated.',
    });
    return;
  }
  next();
}

export function requireEmployer(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (!hasEmployerRole(req.user)) {
    res.status(403).json({
      error: 'Employer access required. Worker accounts cannot create or manage job posts.',
    });
    return;
  }
  next();
}
