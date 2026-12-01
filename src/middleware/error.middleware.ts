import type { NextFunction, Request, Response } from 'express';
import { isAppError } from '../utils/AppError.js';
import type { FieldError } from '../types/index.js';


export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({
    success: false,
    message: 'Route not found',
  });
}

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (isAppError(error)) {
    const body: { success: false; message: string; errors?: FieldError[] } = {
      success: false,
      message: error.message,
    };
    if (error.errors && error.errors.length > 0) {
      body.errors = error.errors;
    }
    res.status(error.statusCode).json(body);
    return;
  }

  if (process.env.NODE_ENV !== 'test') {
    console.error('[error] unexpected failure:', error);
  }
  res.status(500).json({
    success: false,
    message: 'Internal Server Error',
  });
}
