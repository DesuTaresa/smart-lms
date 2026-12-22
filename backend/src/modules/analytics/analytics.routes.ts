import { Router, Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../lib/errors';
import { recordAuditLog } from '../../lib/audit';
import { getCertificateReadiness } from '../certificates/issueHelper';
import { authenticate } from '../../middleware/auth.middleware';
import { requirePermission, requireRoles } from '../../middleware/rbac.middleware';
import { validateBody } from '../../middleware/validate.middleware';

export const analyticsRouter = Router();
analyticsRouter.use(authenticate);

const sendNotificationSchema = z.object({
  targetRole: z.enum(['ALL', 'STUDENT', 'TRAINER', 'ADMIN']).default('STUDENT'),
  userId: z.string().optional(),
  title: z.string().trim().min(2).max(150),
  message: z.string().trim().min(4).max(2000),
  type: z.string().trim().max(40).default('ANNOUNCEMENT')
});

const updateTemplateSchema = z.object({
  headerTitle: z.string().trim().min(3).max(160).optional(),
  subtitle: z.string().trim().min(3).max(400).optional(),
  signerName: z.string().trim().min(2).max(120).optional(),
  signerTitle: z.string().trim().min(2).max(160).optional(),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  footerText: z.string().trim().min(3).max(300).optional()
});

analyticsRouter.get('/overview', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const role = req.user!.role;

    if (role === 'STUDENT' && req.user!.studentProfileId) {
      const studentId = req.user!.studentProfileId;
      const [
        enrollments,
        certificates,
        notifications,
        completedLessons,
        quizAttempts,
        bookmarks,
        achievements,
        recommendedCourses,
        projectAssignments,
        practiceSets
      ] = await Promise.all([
        prisma.studentEnrollment.findMany({
          where: { studentId },
          include: {
            course: { select: { id: true, title: true, code: true, category: true, difficulty: true, languageTag: true } },
            certificateRequest: true
          }
        }),
        prisma.certificate.count({ where: { studentId, status: 'ACTIVE' } }),
        prisma.notification.count({ where: { userId: req.user!.id, isRead: false } }),
        prisma.lessonProgress.count({ where: { studentId, completed: true } }),
        prisma.quizAttempt.findMany({
          where: { studentId },
          include: { quiz: { select: { title: true, isFinalExam: true, course: { select: { code: true } } } } },
          orderBy: { submittedAt: 'desc' },
          take: 8
        }),
        prisma.lessonBookmark.findMany({
          where: { studentId },
          include: { lesson: { select: { id: true, title: true, module: { select: { courseId: true } } } } },
          orderBy: { createdAt: 'desc' },
          take: 6
        }),
        prisma.studentAchievement.findMany({
          where: { studentId },
          include: { achievement: true },
          orderBy: { awardedAt: 'desc' }
        }),
        prisma.course.findMany({
          where: {
            isPublished: true,
            enrollments: { none: { studentId } }
          },
          select: { id: true, code: true, title: true, category: true, difficulty: true, languageTag: true, durationHours: true },
          take: 4
        }),
        prisma.projectAssignment.findMany({
          where: { studentId },
          include: {
            course: { select: { id: true, code: true, title: true } },
            project: { select: { id: true, title: true, passingScorePct: true } },
            submissions: { orderBy: { submittedAt: 'desc' }, take: 1 }
          },
          orderBy: { updatedAt: 'desc' }
        }),
        prisma.practiceQuestionSet.findMany({
          where: { studentId },
          select: { id: true, weakTopic: true, difficulty: true, scorePct: true, createdAt: true },
          orderBy: { createdAt: 'desc' },
          take: 6
        })
      ]);

      const courseReadiness = await Promise.all(
        enrollments.map(async (e) => ({
          courseId: e.courseId,
          courseCode: e.course.code,
          courseTitle: e.course.title,
          ...(await getCertificateReadiness(studentId, e.courseId))
        }))
      );

      const avgProgress =
        enrollments.length > 0
          ? Math.round(enrollments.reduce((acc, e) => acc + e.overallProgressPct, 0) / enrollments.length)
          : 0;
      const avgQuizScorePct =
        quizAttempts.length > 0
          ? Math.round(quizAttempts.reduce((acc, a) => acc + a.scorePct, 0) / quizAttempts.length)
          : 0;
      res.json({
        success: true,
        data: {
          enrolledCourses: enrollments.length,
          averageProgressPct: avgProgress,
          issuedCertificates: certificates,
          unreadNotifications: notifications,
          completedLessons,
          avgQuizScorePct,
          enrollments,
          quizAttempts,
          bookmarks,
          achievements,
          recommendedCourses,
          projectAssignments,
          practiceSets,
          courseReadiness
        }
      });
      return;
    }

    if (role === 'TRAINER' && req.user!.trainerProfileId) {
      const trainerId = req.user!.trainerProfileId;
      const assignments = await prisma.trainerAssignment.findMany({
        where: { trainerId, status: 'ACTIVE' },
        include: { course: { include: { _count: { select: { enrollments: true, modules: true } } } } }
      });
      const modulesUploaded = await prisma.learningModule.count({ where: { uploadedById: req.user!.id } });
      res.json({
        success: true,
        data: {
          assignedCourses: assignments.length,
          modulesUploaded,
          totalEnrolledStudents: assignments.reduce((acc, a) => acc + a.course._count.enrollments, 0),
          assignments
        }
      });
      return;
    }

    // ADMIN or SUPER_ADMIN
    const [
      totalStudents,
      totalTrainers,
      totalAdmins,
      totalCourses,
      pendingCertificates,
      issuedCertificates,
      recentAuditLogs
    ] = await Promise.all([
      prisma.studentProfile.count(),
      prisma.trainerProfile.count(),
      prisma.adminProfile.count(),
      prisma.course.count(),
      prisma.certificateRequest.count({ where: { status: 'PENDING_VERIFICATION' } }),
      prisma.certificate.count({ where: { status: 'ACTIVE' } }),
      prisma.auditLog.findMany({
        include: { actor: { select: { fullName: true, email: true } } },
        orderBy: { createdAt: 'desc' },
        take: 10
      })
    ]);

    res.json({
      success: true,
      data: {
        totalStudents,
        totalTrainers,
        totalAdmins,
        totalCourses,
        pendingCertificates,
        issuedCertificates,
        recentAuditLogs
      }
    });
  } catch (err) {
    next(err);
  }
});

analyticsRouter.get(
  '/audit-logs',
  requireRoles('ADMIN', 'SUPER_ADMIN'),
  requirePermission('VIEW_REPORTS'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const limit = Math.min(200, Math.max(10, Number(req.query.limit || 60)));
      const logs = await prisma.auditLog.findMany({
        include: { actor: { select: { id: true, fullName: true, email: true } } },
        orderBy: { createdAt: 'desc' },
        take: limit
      });
      res.json({ success: true, data: logs });
    } catch (err) {
      next(err);
    }
  }
);

analyticsRouter.get('/notifications', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const list = await prisma.notification.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
      take: 50
    });
    res.json({ success: true, data: list });
  } catch (err) {
    next(err);
  }
});

analyticsRouter.patch('/notifications/:id/read', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const existing = await prisma.notification.findUnique({ where: { id: req.params.id } });
    if (!existing || existing.userId !== req.user!.id) {
      return next(new AppError('Notification not found', 404, 'NOT_FOUND'));
    }
    const updated = await prisma.notification.update({
      where: { id: existing.id },
      data: { isRead: true, readAt: new Date() }
    });
    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

analyticsRouter.post(
  '/notifications/send',
  requireRoles('ADMIN', 'SUPER_ADMIN'),
  requirePermission('SEND_NOTIFICATIONS'),
  validateBody(sendNotificationSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      let recipientIds: string[] = [];
      if (req.body.userId) {
        recipientIds = [req.body.userId];
      } else {
        const users = await prisma.user.findMany({
          where: {
            isActive: true,
            ...(req.body.targetRole !== 'ALL' ? { role: { code: req.body.targetRole } } : {})
          },
          select: { id: true }
        });
        recipientIds = users.map((u) => u.id);
      }

      if (recipientIds.length > 0) {
        await prisma.notification.createMany({
          data: recipientIds.map((userId) => ({
            userId,
            title: req.body.title,
            message: req.body.message,
            type: req.body.type
          }))
        });
      }

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'NOTIFICATIONS_SENT',
        entityType: 'NOTIFICATION',
        ipAddress: req.ip,
        details: { targetRole: req.body.targetRole, recipientCount: recipientIds.length }
      });

      res.status(201).json({ success: true, data: { sentCount: recipientIds.length } });
    } catch (err) {
      next(err);
    }
  }
);

analyticsRouter.get('/templates', requireRoles('ADMIN', 'SUPER_ADMIN'), async (_req, res, next) => {
  try {
    const templates = await prisma.certificateTemplate.findMany({ orderBy: { updatedAt: 'desc' } });
    res.json({ success: true, data: templates });
  } catch (err) {
    next(err);
  }
});

analyticsRouter.put(
  '/templates/:id',
  requireRoles('SUPER_ADMIN'),
  validateBody(updateTemplateSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const updated = await prisma.certificateTemplate.update({
        where: { id: req.params.id },
        data: req.body
      });
      await recordAuditLog({
        actorId: req.user!.id,
        action: 'CERTIFICATE_TEMPLATE_UPDATED',
        entityType: 'CERTIFICATE_TEMPLATE',
        entityId: updated.id,
        ipAddress: req.ip
      });
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

analyticsRouter.get('/settings', requireRoles('ADMIN', 'SUPER_ADMIN'), async (_req, res, next) => {
  try {
    const settings = await prisma.systemSetting.findMany({ orderBy: { key: 'asc' } });
    res.json({ success: true, data: settings });
  } catch (err) {
    next(err);
  }
});

analyticsRouter.put(
  '/settings',
  requireRoles('ADMIN', 'SUPER_ADMIN'),
  requirePermission('MANAGE_SETTINGS'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { key, value, description } = req.body as {
        key?: string;
        value?: Record<string, unknown>;
        description?: string;
      };
      if (!key || !value) return next(new AppError('Setting key and value are required.', 400, 'VALIDATION_ERROR'));

      const saved = await prisma.systemSetting.upsert({
        where: { key },
        update: { value: value as Prisma.InputJsonValue, ...(description ? { description } : {}) },
        create: { key, value: value as Prisma.InputJsonValue, description: description || null }
      });

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'SYSTEM_SETTING_UPDATED',
        entityType: 'SYSTEM_SETTING',
        entityId: saved.id,
        ipAddress: req.ip,
        details: { key }
      });

      res.json({ success: true, data: saved });
    } catch (err) {
      next(err);
    }
  }
);
