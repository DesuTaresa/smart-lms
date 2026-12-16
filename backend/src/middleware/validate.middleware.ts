import { NextFunction, Request, Response } from 'express';
import { ZodSchema } from 'zod';
import { AppError } from '../lib/errors';

export function validateBody<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return next(
        new AppError(
          firstIssue?.message || 'Validation failed.',
          400,
          'VALIDATION_ERROR',
          parsed.error.flatten()
        )
      );
    }
    req.body = parsed.data;
    next();
  };
}
