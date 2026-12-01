import type { NextFunction, Request, Response } from 'express';
import { ZodError, type ZodType } from 'zod';
import { AppError } from '../utils/AppError.js';

function zodToAppError(error: ZodError): AppError {
  const fieldErrors = error.issues.map((issue) => ({
    field: issue.path.length > 0 ? issue.path.join('.') : 'body',
    message: issue.message,
  }));
  return new AppError(400, 'Validation Error', fieldErrors);
}

export function validateBody<T>(schema: ZodType<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const parsed = schema.parse(req.body ?? {});
      req.body = parsed as T;
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        next(zodToAppError(error));
        return;
      }
      next(error);
    }
  };
}


export function validateQuery<T>(schema: ZodType<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const parsed = schema.parse(req.query ?? {});
      Object.assign(req.query, parsed);
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        next(zodToAppError(error));
        return;
      }
      next(error);
    }
  };
}

export function validateParam<K extends string, T>(
  key: K,
  schema: ZodType<T>,
): (req: Request, _res: Response, next: NextFunction) => void {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const parsed = schema.parse(req.params[key]);
      (req.params as Record<string, unknown>)[key] = parsed;
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        next(zodToAppError(error));
        return;
      }
      next(error);
    }
  };
}
