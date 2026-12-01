
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import type { AuthUser, Role } from '../types/index.js';

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

const BEARER_PREFIX = 'Bearer ';


function extractToken(header: unknown): string | null {
  if (typeof header !== 'string') return null;
  const trimmed = header.trim();
  if (trimmed.length === 0) return null;
  if (trimmed.startsWith(BEARER_PREFIX)) {
    const token = trimmed.slice(BEARER_PREFIX.length).trim();
    return token.length > 0 ? token : null;
  }
  return trimmed;
}

export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  try {
    const token = extractToken(req.headers.authorization);
    if (!token) {
      throw new AppError(401, 'Authentication token is required');
    }

    let payload: string | jwt.JwtPayload;
    try {
      payload = jwt.verify(token, env.JWT_SECRET);
    } catch {
      throw new AppError(401, 'Invalid or expired authentication token');
    }

    if (typeof payload === 'string' || typeof payload !== 'object') {
      throw new AppError(401, 'Invalid or expired authentication token');
    }

    const id = Number((payload as jwt.JwtPayload).id);
    const role = (payload as jwt.JwtPayload).role as Role;

    if (!Number.isInteger(id) || (role !== 'attendee' && role !== 'organizer')) {
      throw new AppError(401, 'Invalid or expired authentication token');
    }

    req.user = { id, role };
    next();
  } catch (error) {
    next(error);
  }
}

export function optionalAuthenticate(req: Request, _res: Response, next: NextFunction): void {
  try {
    const token = extractToken(req.headers.authorization);
    if (token) {
      try {
        const payload = jwt.verify(token, env.JWT_SECRET);
        if (typeof payload === 'object' && payload !== null) {
          const id = Number((payload as jwt.JwtPayload).id);
          const role = (payload as jwt.JwtPayload).role as Role;
          if (Number.isInteger(id) && (role === 'attendee' || role === 'organizer')) {
            req.user = { id, role };
          }
        }
      } catch {
        // invalid token on a public route -> treated as anonymous
      }
    }
    next();
  } catch (error) {
    next(error);
  }
}

export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, 'Authentication token is required'));
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(new AppError(403, 'You do not have permission to perform this action'));
      return;
    }
    next();
  };
}
