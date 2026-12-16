import { NextFunction, Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { verifyAuthToken } from '../lib/jwt';
import { AppError } from '../lib/errors';
import { UserRoleCode } from '../lib/emailValidation';

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: UserRoleCode;
  language: 'EN' | 'OM' | 'AM';
  permissions: string[];
  studentProfileId?: string;
  trainerProfileId?: string;
  adminProfileId?: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export async function authenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    let token: string | undefined;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    } else if (typeof req.cookies?.smart_lms_token === 'string') {
      token = req.cookies.smart_lms_token;
    }

    if (!token) {
      return next(new AppError('Authentication required. Please sign in.', 401, 'UNAUTHORIZED'));
    }

    const decoded = verifyAuthToken(token);
    const dbUser = await prisma.user.findUnique({
      where: { id: decoded.userId },
      include: {
        role: true,
        languagePreference: true,
        studentProfile: { select: { id: true } },
        trainerProfile: { select: { id: true } },
        adminProfile: {
          include: {
            permissions: {
              include: { permission: true }
            }
          }
        }
      }
    });

    if (!dbUser || !dbUser.isActive) {
      return next(new AppError('Account not found or deactivated.', 401, 'ACCOUNT_INACTIVE'));
    }

    const permissions =
      dbUser.role.code === 'SUPER_ADMIN'
        ? ['*']
        : (dbUser.adminProfile?.permissions.map((ap) => ap.permission.code) || []);

    req.user = {
      id: dbUser.id,
      email: dbUser.email,
      fullName: dbUser.fullName,
      phone: dbUser.phone,
      role: dbUser.role.code,
      language: dbUser.languagePreference?.language || 'EN',
      permissions,
      studentProfileId: dbUser.studentProfile?.id,
      trainerProfileId: dbUser.trainerProfile?.id,
      adminProfileId: dbUser.adminProfile?.id
    };

    next();
  } catch {
    next(new AppError('Invalid or expired authentication token.', 401, 'INVALID_TOKEN'));
  }
}
