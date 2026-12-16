import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import PDFDocument from 'pdfkit';
import { z } from 'zod';
import { env } from '../../config/env';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../lib/errors';
import { generateQrSvg } from '../../lib/qr';
import { recordAuditLog } from '../../lib/audit';
import { authenticate } from '../../middleware/auth.middleware';
import { requirePermission, requireRoles } from '../../middleware/rbac.middleware';
import { validateBody } from '../../middleware/validate.middleware';

export const attendanceRouter = Router();
attendanceRouter.use(authenticate);

const createSessionSchema = z.object({
  courseId: z.string().min(1),
  moduleId: z.string().optional(),
  trainerId: z.string().optional(),
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().max(1000).optional(),
  learningObjectives: z.string().trim().max(1500).optional(),
  startTime: z.string().min(1),
  endTime: z.string().optional(),
  durationMins: z.coerce.number().int().min(10).max(480).default(60),
  gracePeriodMins: z.coerce.number().int().min(1).max(60).default(15),
  meetingProvider: z.enum(['JITSI', 'CUSTOM']).default('JITSI'),
  meetingUrl: z.string().trim().url().optional().or(z.literal('')),
  isPublished: z.boolean().default(true),
  startImmediately: z.boolean().default(false)
});

const updateSessionSchema = z.object({
  title: z.string().trim().min(3).max(160).optional(),
  description: z.string().trim().max(1000).optional(),
  learningObjectives: z.string().trim().max(1500).optional(),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  durationMins: z.coerce.number().int().min(10).max(480).optional(),
  meetingUrl: z.string().trim().url().optional().or(z.literal('')),
  recordingUrl: z.string().trim().url().optional().or(z.literal('')),
  isPublished: z.boolean().optional()
});

const scanSchema = z.object({
  token: z.string().trim().min(6, 'QR session token is required').max(120)
});

const correctSchema = z.object({
  studentId: z.string().min(1),
  status: z.enum(['PRESENT', 'LATE', 'ABSENT']),
  reason: z.string().trim().min(3, 'Audit reason is required').max(500)
});

export function buildJitsiMeetingInfo(courseCode: string): { roomId: string; meetingUrl: string } {
  const safeCode = courseCode.replace(/[^a-zA-Z0-9]/g, '');
  const roomId = `SmartLMS-${safeCode}-${crypto.randomBytes(6).toString('hex')}`;
  return {
    roomId,
    meetingUrl: `${env.jitsiDomain}/${roomId}`
  };
}

export function evaluateAttendanceStatus(
  scanTime: Date,
  sessionStartTime: Date,
  sessionEndTime: Date,
  gracePeriodMins = 15
): 'PRESENT' | 'LATE' | 'CLOSED' {
  if (scanTime.getTime() > sessionEndTime.getTime()) {
    return 'CLOSED';
  }
  const cutoff = new Date(sessionStartTime.getTime() + gracePeriodMins * 60_000);
  return scanTime.getTime() <= cutoff.getTime() ? 'PRESENT' : 'LATE';
}

async function notifyEnrolledStudents(
  courseId: string,
  title: string,
  message: string,
  type: string,
  metadata: Record<string, unknown>
): Promise<void> {
  const enrolled = await prisma.studentEnrollment.findMany({
    where: { courseId },
    include: { student: { select: { userId: true } } }
  });
  if (enrolled.length === 0) return;
  await prisma.notification.createMany({
    data: enrolled.map((e) => ({
      userId: e.student.userId,
      title,
      message,
      type,
      metadata: metadata as never
    }))
  });
}

async function autoCloseExpiredSessions(): Promise<void> {
  const now = new Date();
  const expiredSessions = await prisma.trainingSession.findMany({
    where: {
      status: { in: ['SCHEDULED', 'ACTIVE'] },
      endTime: { lt: now }
    }
  });

  for (const session of expiredSessions) {
    await closeSessionAndMarkAbsent(session.id);
  }
}

export async function closeSessionAndMarkAbsent(sessionId: string): Promise<number> {
  const session = await prisma.trainingSession.findUnique({ where: { id: sessionId } });
  if (!session) return 0;

  const enrollments = await prisma.studentEnrollment.findMany({
    where: { courseId: session.courseId },
    select: { studentId: true }
  });

  const existingRecords = await prisma.attendanceRecord.findMany({
    where: { sessionId: session.id },
    select: { studentId: true }
  });
  const markedSet = new Set(existingRecords.map((r) => r.studentId));
  const missingStudentIds = enrollments.map((e) => e.studentId).filter((id) => !markedSet.has(id));

  await prisma.$transaction(async (tx) => {
    if (missingStudentIds.length > 0) {
      await tx.attendanceRecord.createMany({
        data: missingStudentIds.map((studentId) => ({
          sessionId: session.id,
          studentId,
          status: 'ABSENT'
        })),
        skipDuplicates: true
      });
    }
    await tx.trainingSession.update({
      where: { id: session.id },
      data: { status: 'CLOSED', closedAt: session.closedAt || new Date() }
    });
    await tx.sessionQrToken.updateMany({
      where: { sessionId: session.id },
      data: { isActive: false }
    });
  });

  return missingStudentIds.length;
}

// Create Live Online Class / Training Session (Assigned Trainer OR Admin/SuperAdmin)
attendanceRouter.post(
  '/sessions',
  requireRoles('TRAINER', 'ADMIN', 'SUPER_ADMIN'),
  validateBody(createSessionSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const role = req.user!.role;
      if (role === 'ADMIN' && !req.user!.permissions.includes('MANAGE_ATTENDANCE')) {
        return next(new AppError('Missing MANAGE_ATTENDANCE permission.', 403, 'FORBIDDEN_PERMISSION'));
      }

      const course = await prisma.course.findUnique({ where: { id: req.body.courseId } });
      if (!course) return next(new AppError('Course not found.', 404, 'NOT_FOUND'));

      let resolvedTrainerId = req.body.trainerId as string | undefined;
      if (role === 'TRAINER') {
        resolvedTrainerId = req.user!.trainerProfileId;
        const assignment = await prisma.trainerAssignment.findFirst({
          where: { courseId: course.id, trainerId: resolvedTrainerId, status: 'ACTIVE' }
        });
        if (!assignment) {
          return next(
            new AppError('You are only permitted to create live sessions for courses assigned to you.', 403, 'NOT_ASSIGNED')
          );
        }
      } else {
        if (!resolvedTrainerId) {
          return next(new AppError('Please select an assigned trainer for this session.', 400, 'TRAINER_REQUIRED'));
        }
      }

      const trainer = await prisma.trainerProfile.findUnique({ where: { id: resolvedTrainerId } });
      if (!trainer) return next(new AppError('Trainer profile not found.', 404, 'NOT_FOUND'));

      const startTime = new Date(req.body.startTime);
      const durationMins = Number(req.body.durationMins || 60);
      const endTime = req.body.endTime
        ? new Date(req.body.endTime)
        : new Date(startTime.getTime() + durationMins * 60_000);

      if (Number.isNaN(startTime.getTime()) || Number.isNaN(endTime.getTime()) || endTime <= startTime) {
        return next(new AppError('Session end time must be after start time.', 400, 'INVALID_TIME_RANGE'));
      }

      const jitsi = buildJitsiMeetingInfo(course.code);
      const customUrl = typeof req.body.meetingUrl === 'string' && req.body.meetingUrl.trim() ? req.body.meetingUrl.trim() : '';
      const meetingUrl = req.body.meetingProvider === 'CUSTOM' && customUrl ? customUrl : jitsi.meetingUrl;
      const meetingRoomId = req.body.meetingProvider === 'CUSTOM' && customUrl ? null : jitsi.roomId;

      const token = `SES-QR-${crypto.randomBytes(8).toString('hex').toUpperCase()}`;
      const status = req.body.startImmediately ? 'ACTIVE' : 'SCHEDULED';

      const created = await prisma.$transaction(async (tx) => {
        const session = await tx.trainingSession.create({
          data: {
            courseId: course.id,
            moduleId: req.body.moduleId || null,
            trainerId: trainer.id,
            createdById: req.user!.id,
            title: req.body.title,
            description: req.body.description || null,
            learningObjectives: req.body.learningObjectives || null,
            sessionDate: startTime,
            startTime,
            endTime,
            durationMins,
            gracePeriodMins: req.body.gracePeriodMins ?? 15,
            meetingProvider: req.body.meetingProvider || 'JITSI',
            meetingRoomId,
            meetingUrl,
            isPublished: Boolean(req.body.isPublished),
            status
          }
        });

        const qr = await tx.sessionQrToken.create({
          data: {
            sessionId: session.id,
            token,
            payload: token,
            isActive: true,
            expiresAt: endTime
          }
        });

        return { session, qr };
      });

      if (created.session.isPublished) {
        await notifyEnrolledStudents(
          course.id,
          'New Live Class Scheduled',
          `Live class "${created.session.title}" for ${course.title} is scheduled on ${startTime.toLocaleString()}.`,
          'LIVE_CLASS',
          { sessionId: created.session.id, courseId: course.id }
        );
      }

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'TRAINING_SESSION_CREATED',
        entityType: 'TRAINING_SESSION',
        entityId: created.session.id,
        ipAddress: req.ip,
        details: { courseId: course.id, trainerId: trainer.id, status, meetingProvider: created.session.meetingProvider }
      });

      res.status(201).json({
        success: true,
        data: {
          ...created.session,
          qrToken: created.qr,
          qrSvg: generateQrSvg(created.qr.token, 260)
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

// List training / live class sessions
attendanceRouter.get('/sessions', async (req: Request, res: Response, next: NextFunction) => {
  try {
    await autoCloseExpiredSessions();

    const role = req.user!.role;
    const courseFilter = typeof req.query.courseId === 'string' && req.query.courseId ? req.query.courseId : undefined;
    const statusFilter = typeof req.query.status === 'string' && req.query.status ? req.query.status : undefined;

    let roleWhere: Record<string, unknown> = {};
    if (role === 'TRAINER') {
      roleWhere = { trainerId: req.user!.trainerProfileId };
    } else if (role === 'STUDENT') {
      const enrollments = await prisma.studentEnrollment.findMany({
        where: { studentId: req.user!.studentProfileId },
        select: { courseId: true }
      });
      roleWhere = {
        courseId: { in: enrollments.map((e) => e.courseId) },
        isPublished: true
      };
    }

    const sessions = await prisma.trainingSession.findMany({
      where: {
        ...roleWhere,
        ...(courseFilter ? { courseId: courseFilter } : {}),
        ...(statusFilter ? { status: statusFilter as never } : {})
      },
      include: {
        course: { select: { id: true, code: true, title: true } },
        trainer: { include: { user: { select: { fullName: true, email: true } } } },
        qrToken: role !== 'STUDENT',
        attendance: {
          ...(role === 'STUDENT' && req.user!.studentProfileId
            ? { where: { studentId: req.user!.studentProfileId } }
            : {}),
          include: {
            student: { include: { user: { select: { fullName: true, email: true } } } }
          }
        }
      },
      orderBy: { startTime: 'desc' }
    });

    const enriched = sessions.map((s) => {
      const presentCount = s.attendance.filter((a) => a.status === 'PRESENT').length;
      const lateCount = s.attendance.filter((a) => a.status === 'LATE').length;
      const absentCount = s.attendance.filter((a) => a.status === 'ABSENT').length;
      return {
        ...s,
        counts: { presentCount, lateCount, absentCount },
        qrSvg: role !== 'STUDENT' && s.qrToken ? generateQrSvg(s.qrToken.token, 240) : undefined
      };
    });

    res.json({ success: true, data: enriched });
  } catch (err) {
    next(err);
  }
});

// Edit / Reschedule upcoming session (Owner Trainer OR Admin/SuperAdmin)
attendanceRouter.patch(
  '/sessions/:id',
  requireRoles('TRAINER', 'ADMIN', 'SUPER_ADMIN'),
  validateBody(updateSessionSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const existing = await prisma.trainingSession.findUnique({
        where: { id: req.params.id },
        include: { course: true }
      });
      if (!existing) return next(new AppError('Live class session not found.', 404, 'NOT_FOUND'));

      if (req.user!.role === 'TRAINER' && existing.trainerId !== req.user!.trainerProfileId) {
        return next(new AppError('You can only edit your own scheduled sessions.', 403, 'FORBIDDEN'));
      }
      if (req.user!.role === 'ADMIN' && !req.user!.permissions.includes('MANAGE_ATTENDANCE')) {
        return next(new AppError('Missing MANAGE_ATTENDANCE permission.', 403, 'FORBIDDEN_PERMISSION'));
      }

      const nextStart = req.body.startTime ? new Date(req.body.startTime) : existing.startTime;
      const nextDuration = req.body.durationMins ?? existing.durationMins;
      const nextEnd = req.body.endTime
        ? new Date(req.body.endTime)
        : req.body.startTime || req.body.durationMins
        ? new Date(nextStart.getTime() + nextDuration * 60_000)
        : existing.endTime;

      const updated = await prisma.$transaction(async (tx) => {
        const ses = await tx.trainingSession.update({
          where: { id: existing.id },
          data: {
            ...(req.body.title ? { title: req.body.title } : {}),
            ...(req.body.description !== undefined ? { description: req.body.description || null } : {}),
            ...(req.body.learningObjectives !== undefined ? { learningObjectives: req.body.learningObjectives || null } : {}),
            sessionDate: nextStart,
            startTime: nextStart,
            endTime: nextEnd,
            durationMins: nextDuration,
            ...(req.body.meetingUrl !== undefined && req.body.meetingUrl ? { meetingUrl: req.body.meetingUrl } : {}),
            ...(req.body.recordingUrl !== undefined ? { recordingUrl: req.body.recordingUrl || null } : {}),
            ...(req.body.isPublished !== undefined ? { isPublished: req.body.isPublished } : {})
          }
        });

        await tx.sessionQrToken.updateMany({
          where: { sessionId: ses.id },
          data: { expiresAt: nextEnd }
        });

        return ses;
      });

      if (updated.isPublished && (req.body.startTime || req.body.isPublished === true)) {
        await notifyEnrolledStudents(
          existing.courseId,
          req.body.startTime ? 'Live Class Rescheduled' : 'Live Class Published',
          `Session "${updated.title}" for ${existing.course.title} is scheduled for ${nextStart.toLocaleString()}.`,
          'LIVE_CLASS_UPDATE',
          { sessionId: updated.id, courseId: existing.courseId }
        );
      }

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

// Start Live Class Session (Owner Trainer OR Admin/SuperAdmin)
attendanceRouter.post(
  '/sessions/:id/start',
  requireRoles('TRAINER', 'ADMIN', 'SUPER_ADMIN'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const existing = await prisma.trainingSession.findUnique({
        where: { id: req.params.id },
        include: { course: true }
      });
      if (!existing) return next(new AppError('Live class session not found.', 404, 'NOT_FOUND'));

      if (req.user!.role === 'TRAINER' && existing.trainerId !== req.user!.trainerProfileId) {
        return next(new AppError('You can only start your own assigned sessions.', 403, 'FORBIDDEN'));
      }
      if (existing.status === 'CANCELLED' || existing.status === 'CLOSED') {
        return next(new AppError(`Cannot start a ${existing.status.toLowerCase()} session.`, 400, 'INVALID_STATE'));
      }

      const now = new Date();
      const endTime = existing.endTime <= now ? new Date(now.getTime() + existing.durationMins * 60_000) : existing.endTime;

      const updated = await prisma.$transaction(async (tx) => {
        const ses = await tx.trainingSession.update({
          where: { id: existing.id },
          data: { status: 'ACTIVE', isPublished: true, endTime }
        });
        await tx.sessionQrToken.updateMany({
          where: { sessionId: ses.id },
          data: { isActive: true, expiresAt: endTime }
        });
        return ses;
      });

      await notifyEnrolledStudents(
        existing.courseId,
        'Live Class Has Started',
        `"${updated.title}" (${existing.course.code}) is live now! Open Live Classes to join and scan QR attendance.`,
        'LIVE_CLASS_STARTED',
        { sessionId: updated.id, courseId: existing.courseId }
      );

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'LIVE_SESSION_STARTED',
        entityType: 'TRAINING_SESSION',
        entityId: updated.id,
        ipAddress: req.ip
      });

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

// Cancel Scheduled Live Class Session
attendanceRouter.post(
  '/sessions/:id/cancel',
  requireRoles('TRAINER', 'ADMIN', 'SUPER_ADMIN'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const existing = await prisma.trainingSession.findUnique({
        where: { id: req.params.id },
        include: { course: true }
      });
      if (!existing) return next(new AppError('Session not found.', 404, 'NOT_FOUND'));

      if (req.user!.role === 'TRAINER' && existing.trainerId !== req.user!.trainerProfileId) {
        return next(new AppError('You can only cancel your own sessions.', 403, 'FORBIDDEN'));
      }

      const updated = await prisma.$transaction(async (tx) => {
        const ses = await tx.trainingSession.update({
          where: { id: existing.id },
          data: { status: 'CANCELLED', closedAt: new Date() }
        });
        await tx.sessionQrToken.updateMany({
          where: { sessionId: ses.id },
          data: { isActive: false }
        });
        return ses;
      });

      if (existing.isPublished) {
        await notifyEnrolledStudents(
          existing.courseId,
          'Live Class Cancelled',
          `The scheduled live class "${existing.title}" (${existing.course.code}) has been cancelled.`,
          'LIVE_CLASS_CANCELLED',
          { sessionId: existing.id, courseId: existing.courseId }
        );
      }

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'LIVE_SESSION_CANCELLED',
        entityType: 'TRAINING_SESSION',
        entityId: existing.id,
        ipAddress: req.ip
      });

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

// Authorized Student Join Class (verifies enrollment, publication & session state; checks live attendance on server clock)
attendanceRouter.post('/sessions/:id/join', requireRoles('STUDENT'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const session = await prisma.trainingSession.findUnique({
      where: { id: req.params.id },
      include: { course: true }
    });
    if (!session || !session.isPublished) {
      return next(new AppError('Live class session not found.', 404, 'NOT_FOUND'));
    }
    if (session.status === 'CANCELLED' || session.status === 'CLOSED') {
      return next(new AppError(`This session is ${session.status.toLowerCase()}.`, 400, 'SESSION_UNAVAILABLE'));
    }

    const studentId = req.user!.studentProfileId!;
    const enrollment = await prisma.studentEnrollment.findUnique({
      where: { studentId_courseId: { studentId, courseId: session.courseId } }
    });
    if (!enrollment) {
      return next(new AppError('You are not enrolled in this course and cannot join this live class.', 403, 'NOT_ENROLLED'));
    }

    const now = new Date();
    let attendanceRecord = await prisma.attendanceRecord.findUnique({
      where: { sessionId_studentId: { sessionId: session.id, studentId } }
    });

    if (session.status === 'ACTIVE' && !attendanceRecord && now.getTime() <= session.endTime.getTime()) {
      const evaluated = evaluateAttendanceStatus(now, session.startTime, session.endTime, session.gracePeriodMins);
      if (evaluated !== 'CLOSED') {
        attendanceRecord = await prisma.attendanceRecord.create({
          data: {
            sessionId: session.id,
            studentId,
            status: evaluated,
            scannedAt: now,
            qrTokenUsed: 'LIVE_CLASS_JOIN',
            ipAddress: req.ip || null
          }
        });
      }
    }

    res.json({
      success: true,
      data: {
        sessionId: session.id,
        meetingUrl: session.meetingUrl,
        meetingRoomId: session.meetingRoomId,
        meetingProvider: session.meetingProvider,
        attendanceStatus: attendanceRecord?.status || null
      }
    });
  } catch (err) {
    next(err);
  }
});

// Session detail + QR SVG + roster (Admin / Super Admin / Assigned Trainer)
attendanceRouter.get(
  '/sessions/:id',
  requireRoles('TRAINER', 'ADMIN', 'SUPER_ADMIN'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await autoCloseExpiredSessions();
      const session = await prisma.trainingSession.findUnique({
        where: { id: req.params.id },
        include: {
          course: {
            include: {
              enrollments: {
                include: {
                  student: { include: { user: { select: { fullName: true, email: true } } } }
                }
              }
            }
          },
          trainer: { include: { user: { select: { fullName: true, email: true } } } },
          qrToken: true,
          attendance: {
            include: {
              student: { include: { user: { select: { fullName: true, email: true } } } }
            }
          }
        }
      });
      if (!session) return next(new AppError('Training session not found.', 404, 'NOT_FOUND'));

      if (req.user!.role === 'TRAINER' && session.trainerId !== req.user!.trainerProfileId) {
        return next(new AppError('Access denied for unassigned training session.', 403, 'FORBIDDEN'));
      }

      const byStudent = new Map(session.attendance.map((a) => [a.studentId, a]));
      const roster = session.course.enrollments.map((enr) => {
        const rec = byStudent.get(enr.studentId);
        return {
          studentId: enr.studentId,
          studentCode: enr.student.studentCode,
          fullName: enr.student.user.fullName,
          email: enr.student.user.email,
          status: rec?.status || (session.status === 'CLOSED' ? 'ABSENT' : 'PENDING'),
          scannedAt: rec?.scannedAt || null,
          correctionReason: rec?.correctionReason || null
        };
      });

      res.json({
        success: true,
        data: {
          session,
          qrSvg: session.qrToken ? generateQrSvg(session.qrToken.token, 260) : null,
          roster
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

// Admin / Trainer: Close session & automatically mark non-attending enrolled students ABSENT
attendanceRouter.post(
  '/sessions/:id/close',
  requireRoles('TRAINER', 'ADMIN', 'SUPER_ADMIN'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const session = await prisma.trainingSession.findUnique({ where: { id: req.params.id } });
      if (!session) return next(new AppError('Training session not found.', 404, 'NOT_FOUND'));
      if (req.user!.role === 'TRAINER' && session.trainerId !== req.user!.trainerProfileId) {
        return next(new AppError('Access denied.', 403, 'FORBIDDEN'));
      }

      const markedAbsent = await closeSessionAndMarkAbsent(session.id);

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'TRAINING_SESSION_CLOSED',
        entityType: 'TRAINING_SESSION',
        entityId: session.id,
        ipAddress: req.ip,
        details: { autoMarkedAbsentCount: markedAbsent }
      });

      res.json({ success: true, data: { sessionId: session.id, status: 'CLOSED', autoMarkedAbsentCount: markedAbsent } });
    } catch (err) {
      next(err);
    }
  }
);

// Admin: Audit-logged attendance correction
attendanceRouter.post(
  '/sessions/:id/correct',
  requireRoles('ADMIN', 'SUPER_ADMIN'),
  requirePermission('MANAGE_ATTENDANCE'),
  validateBody(correctSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const session = await prisma.trainingSession.findUnique({ where: { id: req.params.id } });
      if (!session) return next(new AppError('Training session not found.', 404, 'NOT_FOUND'));

      const record = await prisma.attendanceRecord.upsert({
        where: { sessionId_studentId: { sessionId: session.id, studentId: req.body.studentId } },
        update: {
          status: req.body.status,
          markedByAdminId: req.user!.id,
          correctionReason: req.body.reason
        },
        create: {
          sessionId: session.id,
          studentId: req.body.studentId,
          status: req.body.status,
          markedByAdminId: req.user!.id,
          correctionReason: req.body.reason
        }
      });

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'ATTENDANCE_MANUALLY_CORRECTED',
        entityType: 'ATTENDANCE_RECORD',
        entityId: record.id,
        ipAddress: req.ip,
        details: { sessionId: session.id, studentId: req.body.studentId, status: req.body.status, reason: req.body.reason }
      });

      res.json({ success: true, data: record });
    } catch (err) {
      next(err);
    }
  }
);

// Export session attendance report to CSV or PDF
attendanceRouter.get(
  '/sessions/:id/export',
  requireRoles('TRAINER', 'ADMIN', 'SUPER_ADMIN'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await autoCloseExpiredSessions();
      const format = req.query.format === 'pdf' ? 'pdf' : 'csv';
      const session = await prisma.trainingSession.findUnique({
        where: { id: req.params.id },
        include: {
          course: {
            include: {
              enrollments: {
                include: { student: { include: { user: { select: { fullName: true, email: true } } } } }
              }
            }
          },
          attendance: true
        }
      });
      if (!session) return next(new AppError('Training session not found.', 404, 'NOT_FOUND'));
      if (req.user!.role === 'TRAINER' && session.trainerId !== req.user!.trainerProfileId) {
        return next(new AppError('Access denied for unassigned training session.', 403, 'FORBIDDEN'));
      }

      const byStudent = new Map(session.attendance.map((a) => [a.studentId, a]));
      const rows = session.course.enrollments.map((enr) => {
        const rec = byStudent.get(enr.studentId);
        return {
          studentCode: enr.student.studentCode,
          fullName: enr.student.user.fullName,
          email: enr.student.user.email,
          status: rec?.status || (session.status === 'CLOSED' ? 'ABSENT' : 'PENDING'),
          scannedAt: rec?.scannedAt ? rec.scannedAt.toISOString() : '-'
        };
      });

      if (format === 'csv') {
        const header = 'Student Code,Full Name,Email,Attendance Status,Server Scan Timestamp\n';
        const body = rows
          .map((r) => `"${r.studentCode}","${r.fullName.replace(/"/g, '""')}","${r.email}","${r.status}","${r.scannedAt}"`)
          .join('\n');
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="attendance-${session.id}.csv"`);
        res.send(header + body);
        return;
      }

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="attendance-${session.id}.pdf"`);
      const doc = new PDFDocument({ margin: 40 });
      doc.pipe(res);
      doc.fontSize(16).font('Helvetica-Bold').text(`SmartLMS Attendance Report: ${session.title}`);
      doc.fontSize(10).font('Helvetica').text(`Course: ${session.course.title} (${session.course.code}) | Status: ${session.status}`);
      doc.text(`Start: ${session.startTime.toISOString()} | End: ${session.endTime.toISOString()} (15-min Grace Period)`);
      doc.moveDown();

      for (const r of rows) {
        doc.fontSize(10).text(`${r.studentCode} | ${r.fullName} (${r.email}) — ${r.status} [Scanned: ${r.scannedAt}]`);
      }
      doc.end();
    } catch (err) {
      next(err);
    }
  }
);

// Student: Scan session QR code (uses BACKEND SERVER CLOCK ONLY!)
attendanceRouter.post(
  '/scan',
  requireRoles('STUDENT'),
  validateBody(scanSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rawInput = req.body.token.trim();
      const extractedToken = rawInput.includes('token=')
        ? new URL(rawInput, 'http://localhost').searchParams.get('token') || rawInput
        : rawInput;

      const qr = await prisma.sessionQrToken.findUnique({
        where: { token: extractedToken },
        include: { session: { include: { course: true } } }
      });

      if (!qr) return next(new AppError('Invalid attendance QR token.', 404, 'INVALID_QR_TOKEN'));

      const now = new Date();
      const session = qr.session;

      if (!qr.isActive || session.status === 'CLOSED' || session.status === 'CANCELLED' || now.getTime() > session.endTime.getTime()) {
        if ((session.status === 'SCHEDULED' || session.status === 'ACTIVE') && now.getTime() > session.endTime.getTime()) {
          await closeSessionAndMarkAbsent(session.id);
        }
        return next(new AppError('This training session QR code has closed, expired, or been cancelled.', 400, 'SESSION_CLOSED'));
      }

      const studentId = req.user!.studentProfileId!;
      const enrollment = await prisma.studentEnrollment.findUnique({
        where: { studentId_courseId: { studentId, courseId: session.courseId } }
      });
      if (!enrollment) {
        return next(new AppError('You are not enrolled in the course for this training session.', 403, 'NOT_ENROLLED'));
      }

      const existing = await prisma.attendanceRecord.findUnique({
        where: { sessionId_studentId: { sessionId: session.id, studentId } }
      });
      if (existing) {
        return next(
          new AppError(
            `Duplicate scan prevented: your attendance for this session is already recorded as ${existing.status}.`,
            409,
            'DUPLICATE_ATTENDANCE'
          )
        );
      }

      const evaluated = evaluateAttendanceStatus(now, session.startTime, session.endTime, session.gracePeriodMins);
      if (evaluated === 'CLOSED') {
        await closeSessionAndMarkAbsent(session.id);
        return next(new AppError('Session attendance window has closed.', 400, 'SESSION_CLOSED'));
      }

      const record = await prisma.attendanceRecord.create({
        data: {
          sessionId: session.id,
          studentId,
          status: evaluated,
          scannedAt: now,
          qrTokenUsed: qr.token,
          ipAddress: req.ip || null
        }
      });

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'ATTENDANCE_QR_SCANNED',
        entityType: 'ATTENDANCE_RECORD',
        entityId: record.id,
        ipAddress: req.ip,
        details: { sessionId: session.id, status: evaluated, serverTimestamp: now.toISOString() }
      });

      res.status(201).json({
        success: true,
        data: {
          record,
          session: {
            id: session.id,
            title: session.title,
            courseTitle: session.course.title,
            startTime: session.startTime,
            endTime: session.endTime
          },
          message:
            evaluated === 'PRESENT'
              ? 'Attendance recorded as PRESENT (checked in within the 15-minute grace period).'
              : 'Attendance recorded as LATE (checked in more than 15 minutes after session start).'
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

// Student: Personal attendance dashboard & history
attendanceRouter.get('/my', requireRoles('STUDENT'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    await autoCloseExpiredSessions();

    const studentId = req.user!.studentProfileId!;
    const enrollments = await prisma.studentEnrollment.findMany({
      where: { studentId },
      select: { courseId: true }
    });
    const enrolledCourseIds = enrollments.map((e) => e.courseId);

    const sessions = await prisma.trainingSession.findMany({
      where: { courseId: { in: enrolledCourseIds }, isPublished: true, status: { not: 'CANCELLED' } },
      include: {
        course: { select: { id: true, code: true, title: true } },
        trainer: { include: { user: { select: { fullName: true } } } },
        attendance: { where: { studentId } }
      },
      orderBy: { startTime: 'desc' }
    });

    const history = sessions.map((s) => {
      const rec = s.attendance[0];
      const attendanceStatus: string = rec?.status || (s.status === 'CLOSED' ? 'ABSENT' : 'UPCOMING');
      return {
        sessionId: s.id,
        title: s.title,
        course: s.course,
        trainerName: s.trainer.user.fullName,
        startTime: s.startTime,
        endTime: s.endTime,
        gracePeriodMins: s.gracePeriodMins,
        sessionStatus: s.status,
        attendanceStatus,
        scannedAt: rec?.scannedAt || null
      };
    });

    const totalSessions = history.filter((h) => h.attendanceStatus !== 'UPCOMING').length;
    const presentSessions = history.filter((h) => h.attendanceStatus === 'PRESENT').length;
    const lateSessions = history.filter((h) => h.attendanceStatus === 'LATE').length;
    const absentSessions = history.filter((h) => h.attendanceStatus === 'ABSENT').length;
    const attendancePct =
      totalSessions > 0 ? Math.round(((presentSessions + lateSessions) / totalSessions) * 100) : 100;

    res.json({
      success: true,
      data: {
        summary: {
          totalSessions: history.length,
          presentSessions,
          lateSessions,
          absentSessions,
          attendancePct
        },
        history
      }
    });
  } catch (err) {
    next(err);
  }
});
