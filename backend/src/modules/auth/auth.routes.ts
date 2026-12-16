import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { env } from '../../config/env';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../lib/errors';
import { hashPassword, verifyPassword } from '../../lib/password';
import { signAuthToken } from '../../lib/jwt';
import { getRoleEmailError, isValidRoleEmail, normalizeEmail, UserRoleCode } from '../../lib/emailValidation';
import { recordAuditLog } from '../../lib/audit';
import { authenticate } from '../../middleware/auth.middleware';
import { validateBody } from '../../middleware/validate.middleware';

export const authRouter = Router();

const studentRegisterSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name is required').max(120),
    email: z.string().trim().email('Valid email address is required'),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
    confirmPassword: z.string().min(8, 'Confirm password is required'),
    phone: z.string().trim().max(40).optional(),
    cohortName: z.string().trim().max(80).optional(),
    preferredLanguage: z.enum(['EN', 'OM', 'AM']).optional()
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword']
  });

const trainerRegisterSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name is required').max(120),
    email: z.string().trim().email('Valid email address is required'),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
    confirmPassword: z.string().min(8, 'Confirm password is required'),
    phone: z.string().trim().min(5, 'Phone number is required').max(40),
    experienceYears: z.coerce.number().int().min(0, 'Experience must be 0 or more').max(60),
    specialization: z.string().trim().min(3, 'Skill specialization is required').max(180),
    bio: z.string().trim().min(10, 'Short professional description is required (min 10 chars)').max(2000),
    skillIds: z.array(z.string().min(1)).min(1, 'Select at least one technical skill'),
    preferredLanguage: z.enum(['EN', 'OM', 'AM']).optional()
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword']
  });

const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(1, 'Password is required'),
  portal: z.enum(['STUDENT', 'MANAGEMENT']).optional()
});

const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Valid email is required')
});

const resetPasswordSchema = z
  .object({
    token: z.string().trim().min(16, 'Valid reset token is required'),
    newPassword: z.string().min(8, 'Password must be at least 8 characters').max(128),
    confirmPassword: z.string().min(8)
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword']
  });

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z.string().min(8, 'New password must be at least 8 characters').max(128),
    confirmPassword: z.string().min(8)
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword']
  });

authRouter.post(
  '/student/register',
  validateBody(studentRegisterSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const normalizedEmail = normalizeEmail(req.body.email);
      const emailErr = getRoleEmailError(normalizedEmail, 'STUDENT');
      if (emailErr) {
        return next(new AppError(emailErr, 400, 'INVALID_STUDENT_EMAIL'));
      }

      const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
      if (existing) {
        return next(new AppError('An account with this email already exists.', 409, 'EMAIL_EXISTS'));
      }

      const studentRole = await prisma.role.findUnique({ where: { code: 'STUDENT' } });
      if (!studentRole) {
        return next(new AppError('Student role is not configured.', 500, 'ROLE_MISSING'));
      }

      const passwordHash = await hashPassword(req.body.password);
      const studentCode = `STU-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

      const created = await prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            email: normalizedEmail,
            passwordHash,
            fullName: req.body.fullName,
            phone: req.body.phone || null,
            roleId: studentRole.id,
            languagePreference: {
              create: { language: req.body.preferredLanguage || 'EN' }
            },
            studentProfile: {
              create: {
                studentCode,
                cohortName: req.body.cohortName || `Cohort ${new Date().getFullYear()}`
              }
            }
          },
          include: {
            role: true,
            studentProfile: true,
            languagePreference: true
          }
        });

        const token = 'STU-QR-' + crypto.randomBytes(8).toString('hex').toUpperCase();
        await tx.qrCodeRecord.create({
          data: {
            token,
            type: 'STUDENT_IDENTITY',
            studentId: user.studentProfile!.id,
            payloadUrl: `${env.studentFrontendUrl}/verify/${token}`
          }
        });

        // Auto-enroll newly registered students in published courses if desired, or let them enroll
        const firstCourse = await tx.course.findFirst({ where: { isPublished: true }, orderBy: { createdAt: 'asc' } });
        if (firstCourse) {
          await tx.studentEnrollment.create({
            data: {
              studentId: user.studentProfile!.id,
              courseId: firstCourse.id,
              status: 'ACTIVE'
            }
          });
        }

        return user;
      });

      await recordAuditLog({
        actorId: created.id,
        action: 'STUDENT_REGISTERED',
        entityType: 'USER',
        entityId: created.id,
        ipAddress: req.ip,
        details: { email: created.email, studentCode }
      });

      const jwtToken = signAuthToken({
        userId: created.id,
        role: 'STUDENT',
        email: created.email
      });

      res.status(201).json({
        success: true,
        data: {
          token: jwtToken,
          user: {
            id: created.id,
            email: created.email,
            fullName: created.fullName,
            phone: created.phone,
            role: 'STUDENT',
            language: created.languagePreference?.language || 'EN',
            studentProfile: created.studentProfile
          }
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

authRouter.post(
  '/trainer/register',
  validateBody(trainerRegisterSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const normalizedEmail = normalizeEmail(req.body.email);
      const emailErr = getRoleEmailError(normalizedEmail, 'TRAINER');
      if (emailErr) {
        return next(new AppError(emailErr, 400, 'INVALID_TRAINER_EMAIL'));
      }

      const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
      if (existing) {
        return next(new AppError('An account with this email already exists.', 409, 'EMAIL_EXISTS'));
      }

      const trainerRole = await prisma.role.findUnique({ where: { code: 'TRAINER' } });
      if (!trainerRole) {
        return next(new AppError('Trainer role is not configured.', 500, 'ROLE_MISSING'));
      }

      const uniqueSkillIds = Array.from(new Set(req.body.skillIds as string[]));
      const validSkills = await prisma.skill.findMany({
        where: { id: { in: uniqueSkillIds } },
        select: { id: true }
      });
      if (validSkills.length === 0) {
        return next(new AppError('Please select valid technical skills.', 400, 'INVALID_SKILLS'));
      }

      const passwordHash = await hashPassword(req.body.password);

      const created = await prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            email: normalizedEmail,
            passwordHash,
            fullName: req.body.fullName,
            phone: req.body.phone,
            roleId: trainerRole.id,
            languagePreference: {
              create: { language: req.body.preferredLanguage || 'EN' }
            },
            trainerProfile: {
              create: {
                experienceYears: req.body.experienceYears,
                specialization: req.body.specialization,
                bio: req.body.bio,
                isAvailable: true,
                profileApproved: true
              }
            }
          },
          include: {
            trainerProfile: true,
            languagePreference: true
          }
        });

        await tx.trainerSkill.createMany({
          data: validSkills.map((s) => ({
            trainerId: user.trainerProfile!.id,
            skillId: s.id,
            proficiencyLevel: 'ADVANCED',
            yearsUsed: Math.max(1, req.body.experienceYears)
          }))
        });

        return user;
      });

      await recordAuditLog({
        actorId: created.id,
        action: 'TRAINER_REGISTERED',
        entityType: 'USER',
        entityId: created.id,
        ipAddress: req.ip,
        details: { email: created.email, skillsCount: validSkills.length }
      });

      const jwtToken = signAuthToken({
        userId: created.id,
        role: 'TRAINER',
        email: created.email
      });

      res.status(201).json({
        success: true,
        data: {
          token: jwtToken,
          user: {
            id: created.id,
            email: created.email,
            fullName: created.fullName,
            phone: created.phone,
            role: 'TRAINER',
            language: created.languagePreference?.language || 'EN',
            trainerProfile: created.trainerProfile
          }
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

authRouter.post('/login', validateBody(loginSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const normalizedEmail = normalizeEmail(req.body.email);
    const { password, portal } = req.body as { password: string; portal?: 'STUDENT' | 'MANAGEMENT' };

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: {
        role: true,
        languagePreference: true,
        studentProfile: true,
        trainerProfile: { include: { skills: { include: { skill: true } } } },
        adminProfile: { include: { permissions: { include: { permission: true } } } },
        superAdminProfile: true
      }
    });

    if (!user) {
      return next(new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS'));
    }
    if (!user.isActive) {
      return next(new AppError('Your account has been deactivated. Contact an administrator.', 403, 'ACCOUNT_DISABLED'));
    }

    const roleCode = user.role.code as UserRoleCode;
    if (!isValidRoleEmail(user.email, roleCode)) {
      return next(new AppError('Account email format does not match assigned role.', 403, 'ROLE_EMAIL_MISMATCH'));
    }

    if (portal === 'STUDENT' && roleCode !== 'STUDENT') {
      return next(
        new AppError(
          'This email belongs to a management account. Please sign in through the Management Portal.',
          403,
          'WRONG_PORTAL_FOR_ROLE'
        )
      );
    }
    if (portal === 'MANAGEMENT' && roleCode === 'STUDENT') {
      return next(
        new AppError(
          'Student accounts cannot access the Management Portal. Please use the Student Portal.',
          403,
          'WRONG_PORTAL_FOR_ROLE'
        )
      );
    }

    const passwordOk = await verifyPassword(password, user.passwordHash);
    if (!passwordOk) {
      return next(new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS'));
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() }
    });

    const permissions =
      roleCode === 'SUPER_ADMIN'
        ? ['*']
        : (user.adminProfile?.permissions.map((ap) => ap.permission.code) || []);

    const token = signAuthToken({
      userId: user.id,
      role: roleCode,
      email: user.email
    });

    await recordAuditLog({
      actorId: user.id,
      action: 'USER_LOGIN',
      entityType: 'USER',
      entityId: user.id,
      ipAddress: req.ip,
      details: { role: roleCode, portal: portal || 'AUTO' }
    });

    res.json({
      success: true,
      data: {
        token,
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          phone: user.phone,
          role: roleCode,
          language: user.languagePreference?.language || 'EN',
          permissions,
          studentProfile: user.studentProfile,
          trainerProfile: user.trainerProfile,
          adminProfile: user.adminProfile,
          superAdminProfile: user.superAdminProfile
        }
      }
    });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      include: {
        role: true,
        languagePreference: true,
        studentProfile: true,
        trainerProfile: {
          include: {
            skills: {
              include: { skill: { include: { category: true } } }
            }
          }
        },
        adminProfile: {
          include: { permissions: { include: { permission: true } } }
        },
        superAdminProfile: true
      }
    });
    if (!user) {
      return next(new AppError('User not found', 404, 'NOT_FOUND'));
    }

    const roleCode = user.role.code;
    const permissions =
      roleCode === 'SUPER_ADMIN'
        ? ['*']
        : (user.adminProfile?.permissions.map((ap) => ap.permission.code) || []);

    res.json({
      success: true,
      data: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
        role: roleCode,
        language: user.languagePreference?.language || 'EN',
        permissions,
        studentProfile: user.studentProfile,
        trainerProfile: user.trainerProfile,
        adminProfile: user.adminProfile,
        superAdminProfile: user.superAdminProfile
      }
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post(
  '/forgot-password',
  validateBody(forgotPasswordSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const normalizedEmail = normalizeEmail(req.body.email);
      const user = await prisma.user.findUnique({
        where: { email: normalizedEmail },
        include: { role: true }
      });

      if (!user) {
        res.json({
          success: true,
          message: 'If an account matches this email, a password reset link has been generated.'
        });
        return;
      }

      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

      await prisma.$transaction([
        prisma.passwordResetToken.updateMany({
          where: { userId: user.id, usedAt: null },
          data: { usedAt: new Date() }
        }),
        prisma.passwordResetToken.create({
          data: {
            userId: user.id,
            tokenHash,
            expiresAt
          }
        })
      ]);

      const baseUrl = user.role.code === 'STUDENT' ? env.studentFrontendUrl : env.managementFrontendUrl;
      const resetLink = `${baseUrl}/reset-password?token=${rawToken}`;

      await recordAuditLog({
        actorId: user.id,
        action: 'PASSWORD_RESET_REQUESTED',
        entityType: 'USER',
        entityId: user.id,
        ipAddress: req.ip
      });

      res.json({
        success: true,
        message: 'If an account matches this email, a password reset link has been generated.',
        ...(env.nodeEnv !== 'production' ? { devResetToken: rawToken, devResetLink: resetLink } : {})
      });
    } catch (err) {
      next(err);
    }
  }
);

authRouter.post(
  '/reset-password',
  validateBody(resetPasswordSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const tokenHash = crypto.createHash('sha256').update(req.body.token).digest('hex');
      const tokenRecord = await prisma.passwordResetToken.findUnique({
        where: { tokenHash },
        include: { user: true }
      });

      if (!tokenRecord || tokenRecord.usedAt || tokenRecord.expiresAt < new Date()) {
        return next(new AppError('Password reset link is invalid or has expired.', 400, 'INVALID_RESET_TOKEN'));
      }

      const newHash = await hashPassword(req.body.newPassword);

      await prisma.$transaction([
        prisma.user.update({
          where: { id: tokenRecord.userId },
          data: { passwordHash: newHash }
        }),
        prisma.passwordResetToken.update({
          where: { id: tokenRecord.id },
          data: { usedAt: new Date() }
        }),
        prisma.notification.create({
          data: {
            userId: tokenRecord.userId,
            title: 'Password Reset Successful',
            message: 'Your SmartLMS account password was reset successfully.',
            type: 'SECURITY'
          }
        })
      ]);

      await recordAuditLog({
        actorId: tokenRecord.userId,
        action: 'PASSWORD_RESET_COMPLETED',
        entityType: 'USER',
        entityId: tokenRecord.userId,
        ipAddress: req.ip
      });

      res.json({
        success: true,
        message: 'Password has been reset successfully. You can now log in with your new password.'
      });
    } catch (err) {
      next(err);
    }
  }
);

authRouter.post(
  '/change-password',
  authenticate,
  validateBody(changePasswordSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
      if (!user) return next(new AppError('User not found', 404, 'NOT_FOUND'));

      const ok = await verifyPassword(req.body.currentPassword, user.passwordHash);
      if (!ok) {
        return next(new AppError('Current password is incorrect.', 400, 'WRONG_CURRENT_PASSWORD'));
      }

      const newHash = await hashPassword(req.body.newPassword);
      await prisma.$transaction([
        prisma.user.update({
          where: { id: user.id },
          data: { passwordHash: newHash }
        }),
        prisma.notification.create({
          data: {
            userId: user.id,
            title: 'Password Updated',
            message: 'Your password was changed successfully.',
            type: 'SECURITY'
          }
        })
      ]);

      await recordAuditLog({
        actorId: user.id,
        action: 'PASSWORD_CHANGED',
        entityType: 'USER',
        entityId: user.id,
        ipAddress: req.ip
      });

      res.json({ success: true, message: 'Password updated successfully.' });
    } catch (err) {
      next(err);
    }
  }
);
