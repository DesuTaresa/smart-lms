import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../lib/errors';
import { hashPassword } from '../../lib/password';
import { getRoleEmailError, normalizeEmail } from '../../lib/emailValidation';
import { recordAuditLog } from '../../lib/audit';
import { authenticate } from '../../middleware/auth.middleware';
import { requirePermission, requireRoles } from '../../middleware/rbac.middleware';
import { validateBody } from '../../middleware/validate.middleware';

export const usersRouter = Router();

usersRouter.use(authenticate);

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(40).optional(),
  cohortName: z.string().trim().max(80).optional(),
  bio: z.string().trim().max(1500).optional(),
  specialization: z.string().trim().max(180).optional(),
  experienceYears: z.coerce.number().int().min(0).max(60).optional(),
  isAvailable: z.boolean().optional()
});

const languageSchema = z.object({
  language: z.enum(['EN', 'OM', 'AM'])
});

const createAdminSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  password: z.string().min(8).max(128),
  phone: z.string().trim().max(40).optional(),
  department: z.string().trim().max(120).optional(),
  permissionCodes: z.array(z.string()).default([])
});

const updateAdminPermissionsSchema = z.object({
  permissionCodes: z.array(z.string())
});

const correctStudentNameSchema = z.object({
  fullName: z.string().trim().min(2, 'Registered full name must be at least 2 characters').max(120),
  reason: z.string().trim().min(3, 'Correction reason is required for audit trail').max(500)
});

export function ensureStudentCannotRename(role: string, requestedFullName?: string): void {
  if (role === 'STUDENT' && requestedFullName !== undefined) {
    throw new AppError(
      'Students are not permitted to modify their registered name. Please contact an authorized Administrator.',
      403,
      'STUDENT_NAME_LOCKED'
    );
  }
}

usersRouter.patch('/me/profile', validateBody(updateProfileSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const role = req.user!.role;

    ensureStudentCannotRename(role, req.body.fullName);

    const updated = await prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: userId },
        data: {
          ...(role !== 'STUDENT' && req.body.fullName ? { fullName: req.body.fullName } : {}),
          ...(req.body.phone !== undefined ? { phone: req.body.phone } : {})
        }
      });

      if (role === 'STUDENT' && req.user!.studentProfileId) {
        await tx.studentProfile.update({
          where: { id: req.user!.studentProfileId },
          data: {
            ...(req.body.cohortName !== undefined ? { cohortName: req.body.cohortName } : {}),
            ...(req.body.bio !== undefined ? { bio: req.body.bio } : {})
          }
        });
      }

      if (role === 'TRAINER' && req.user!.trainerProfileId) {
        await tx.trainerProfile.update({
          where: { id: req.user!.trainerProfileId },
          data: {
            ...(req.body.specialization !== undefined ? { specialization: req.body.specialization } : {}),
            ...(req.body.bio !== undefined ? { bio: req.body.bio } : {}),
            ...(req.body.experienceYears !== undefined ? { experienceYears: req.body.experienceYears } : {}),
            ...(req.body.isAvailable !== undefined ? { isAvailable: req.body.isAvailable } : {})
          }
        });
      }

      return user;
    });

    res.json({ success: true, data: { id: updated.id, fullName: updated.fullName, phone: updated.phone } });
  } catch (err) {
    next(err);
  }
});

usersRouter.patch('/me/language', validateBody(languageSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pref = await prisma.languagePreference.upsert({
      where: { userId: req.user!.id },
      update: { language: req.body.language },
      create: { userId: req.user!.id, language: req.body.language }
    });
    res.json({ success: true, data: pref });
  } catch (err) {
    next(err);
  }
});

// List Students (Admin/SuperAdmin with permission, or Trainer viewing assigned students)
usersRouter.get(
  '/students',
  requireRoles('TRAINER', 'ADMIN', 'SUPER_ADMIN'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
      const page = Math.max(1, Number(req.query.page || 1));
      const limit = Math.min(100, Math.max(1, Number(req.query.limit || 25)));

      if (req.user!.role === 'ADMIN' && !req.user!.permissions.includes('MANAGE_STUDENTS')) {
        return next(new AppError('Missing MANAGE_STUDENTS permission.', 403, 'FORBIDDEN_PERMISSION'));
      }

      let studentWhere: Record<string, unknown> = {};
      if (req.user!.role === 'TRAINER') {
        const assignments = await prisma.trainerAssignment.findMany({
          where: { trainerId: req.user!.trainerProfileId, status: 'ACTIVE' },
          select: { courseId: true, studentId: true }
        });
        const courseIds = assignments.map((a) => a.courseId);
        const directStudentIds = assignments.map((a) => a.studentId).filter((x): x is string => Boolean(x));
        studentWhere = {
          OR: [
            { id: { in: directStudentIds } },
            { enrollments: { some: { courseId: { in: courseIds } } } }
          ]
        };
      }

      const students = await prisma.studentProfile.findMany({
        where: {
          ...studentWhere,
          ...(search
            ? {
                OR: [
                  { studentCode: { contains: search, mode: 'insensitive' } },
                  { user: { fullName: { contains: search, mode: 'insensitive' } } },
                  { user: { email: { contains: search, mode: 'insensitive' } } }
                ]
              }
            : {})
        },
        include: {
          user: { select: { id: true, fullName: true, email: true, phone: true, isActive: true, createdAt: true } },
          enrollments: { include: { course: { select: { id: true, title: true, code: true } } } },
          qrCodes: { where: { type: 'STUDENT_IDENTITY', isActive: true }, take: 1 }
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit
      });

      res.json({ success: true, data: students, meta: { page, limit } });
    } catch (err) {
      next(err);
    }
  }
);

// Toggle Student or Trainer Active Status (Admin / SuperAdmin)
usersRouter.patch(
  '/:id/status',
  requireRoles('ADMIN', 'SUPER_ADMIN'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const target = await prisma.user.findUnique({ where: { id: req.params.id }, include: { role: true } });
      if (!target) return next(new AppError('User not found', 404, 'NOT_FOUND'));

      if (target.role.code === 'SUPER_ADMIN') {
        return next(new AppError('Cannot modify Super Admin status.', 403, 'FORBIDDEN'));
      }
      if (target.role.code === 'ADMIN' && req.user!.role !== 'SUPER_ADMIN') {
        return next(new AppError('Only Super Admin can manage Admin accounts.', 403, 'FORBIDDEN'));
      }
      if (target.role.code === 'STUDENT' && req.user!.role === 'ADMIN' && !req.user!.permissions.includes('MANAGE_STUDENTS')) {
        return next(new AppError('Missing MANAGE_STUDENTS permission.', 403, 'FORBIDDEN_PERMISSION'));
      }
      if (target.role.code === 'TRAINER' && req.user!.role === 'ADMIN' && !req.user!.permissions.includes('MANAGE_TRAINERS')) {
        return next(new AppError('Missing MANAGE_TRAINERS permission.', 403, 'FORBIDDEN_PERMISSION'));
      }

      const isActive = Boolean(req.body.isActive);
      const updated = await prisma.user.update({ where: { id: target.id }, data: { isActive } });

      await recordAuditLog({
        actorId: req.user!.id,
        action: isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
        entityType: 'USER',
        entityId: target.id,
        ipAddress: req.ip
      });

      res.json({ success: true, data: { id: updated.id, isActive: updated.isActive } });
    } catch (err) {
      next(err);
    }
  }
);

// Authorized Admin / Super Admin: Correct a student's registered full name with audit log & notification
usersRouter.patch(
  '/students/:studentId/name',
  requireRoles('ADMIN', 'SUPER_ADMIN'),
  requirePermission('MANAGE_STUDENTS'),
  validateBody(correctStudentNameSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const student = await prisma.studentProfile.findUnique({
        where: { id: req.params.studentId },
        include: { user: true }
      });
      if (!student) return next(new AppError('Student profile not found.', 404, 'NOT_FOUND'));

      const previousName = student.user.fullName;
      const newName = req.body.fullName;

      const updatedUser = await prisma.$transaction(async (tx) => {
        const user = await tx.user.update({
          where: { id: student.userId },
          data: { fullName: newName }
        });

        await tx.notification.create({
          data: {
            userId: student.userId,
            title: 'Registered Name Updated by Administrator',
            message: `Your official registered name was updated from "${previousName}" to "${newName}". Reason: ${req.body.reason}`,
            type: 'ACCOUNT_CORRECTION'
          }
        });

        return user;
      });

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'STUDENT_NAME_CORRECTED',
        entityType: 'STUDENT_PROFILE',
        entityId: student.id,
        ipAddress: req.ip,
        details: { previousName, newName, reason: req.body.reason }
      });

      res.json({
        success: true,
        data: { studentId: student.id, userId: updatedUser.id, fullName: updatedUser.fullName }
      });
    } catch (err) {
      next(err);
    }
  }
);

// Super Admin: List all permissions catalog
usersRouter.get('/permissions', requireRoles('ADMIN', 'SUPER_ADMIN'), async (_req, res, next) => {
  try {
    const permissions = await prisma.permission.findMany({ orderBy: [{ category: 'asc' }, { name: 'asc' }] });
    res.json({ success: true, data: permissions });
  } catch (err) {
    next(err);
  }
});

// Super Admin: List Admins & their assigned permissions
usersRouter.get('/admins', requireRoles('SUPER_ADMIN'), async (_req, res, next) => {
  try {
    const admins = await prisma.adminProfile.findMany({
      include: {
        user: { select: { id: true, fullName: true, email: true, phone: true, isActive: true, createdAt: true } },
        permissions: { include: { permission: true } }
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json({ success: true, data: admins });
  } catch (err) {
    next(err);
  }
});

// Super Admin: Securely create Admin account (cannot self-register publicly)
usersRouter.post(
  '/admins',
  requireRoles('SUPER_ADMIN'),
  validateBody(createAdminSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const normalizedEmail = normalizeEmail(req.body.email);
      const emailErr = getRoleEmailError(normalizedEmail, 'ADMIN');
      if (emailErr) return next(new AppError(emailErr, 400, 'INVALID_ADMIN_EMAIL'));

      const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
      if (existing) return next(new AppError('Admin email already exists.', 409, 'EMAIL_EXISTS'));

      const adminRole = await prisma.role.findUnique({ where: { code: 'ADMIN' } });
      if (!adminRole) return next(new AppError('Admin role not configured.', 500, 'ROLE_MISSING'));

      const perms = await prisma.permission.findMany({
        where: { code: { in: req.body.permissionCodes || [] } }
      });

      const passwordHash = await hashPassword(req.body.password);

      const created = await prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            email: normalizedEmail,
            passwordHash,
            fullName: req.body.fullName,
            phone: req.body.phone || null,
            roleId: adminRole.id,
            languagePreference: { create: { language: 'EN' } },
            adminProfile: {
              create: {
                department: req.body.department || 'Academic Operations',
                createdBySuperAdminId: req.user!.id
              }
            }
          },
          include: { adminProfile: true }
        });

        if (perms.length > 0 && user.adminProfile) {
          await tx.adminPermission.createMany({
            data: perms.map((p) => ({
              adminId: user.adminProfile!.id,
              permissionId: p.id
            }))
          });
        }
        return user;
      });

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'ADMIN_CREATED',
        entityType: 'USER',
        entityId: created.id,
        ipAddress: req.ip,
        details: { email: created.email, permissions: perms.map((p) => p.code) }
      });

      res.status(201).json({ success: true, data: { id: created.id, email: created.email, fullName: created.fullName } });
    } catch (err) {
      next(err);
    }
  }
);

// Super Admin: Update Admin permissions
usersRouter.put(
  '/admins/:adminProfileId/permissions',
  requireRoles('SUPER_ADMIN'),
  validateBody(updateAdminPermissionsSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const admin = await prisma.adminProfile.findUnique({ where: { id: req.params.adminProfileId } });
      if (!admin) return next(new AppError('Admin profile not found.', 404, 'NOT_FOUND'));

      const perms = await prisma.permission.findMany({
        where: { code: { in: req.body.permissionCodes } }
      });

      await prisma.$transaction([
        prisma.adminPermission.deleteMany({ where: { adminId: admin.id } }),
        prisma.adminPermission.createMany({
          data: perms.map((p) => ({ adminId: admin.id, permissionId: p.id }))
        })
      ]);

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'ADMIN_PERMISSIONS_UPDATED',
        entityType: 'ADMIN_PROFILE',
        entityId: admin.id,
        ipAddress: req.ip,
        details: { permissionCodes: perms.map((p) => p.code) }
      });

      res.json({ success: true, data: { adminId: admin.id, permissionCodes: perms.map((p) => p.code) } });
    } catch (err) {
      next(err);
    }
  }
);
