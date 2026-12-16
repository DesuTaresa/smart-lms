import { NextFunction, Request, Response } from 'express';
import { AppError } from '../lib/errors';
import { UserRoleCode } from '../lib/emailValidation';

export function requireRoles(...allowedRoles: UserRoleCode[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401, 'UNAUTHORIZED'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(
          `Access denied. Role ${req.user.role} is not authorized for this resource.`,
          403,
          'FORBIDDEN_ROLE'
        )
      );
    }
    next();
  };
}

export function requirePermission(permissionCode: string) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401, 'UNAUTHORIZED'));
    }
    if (req.user.role === 'SUPER_ADMIN' || req.user.permissions.includes('*')) {
      return next();
    }
    if (req.user.role === 'ADMIN' && req.user.permissions.includes(permissionCode)) {
      return next();
    }
    return next(
      new AppError(
        `Missing required administrator permission: ${permissionCode}. Ask Super Admin to grant access.`,
        403,
        'FORBIDDEN_PERMISSION'
      )
    );
  };
}
