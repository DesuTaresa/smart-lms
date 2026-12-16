import { Router, Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { z } from 'zod';
import { env } from '../../config/env';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../lib/errors';
import { recordAuditLog } from '../../lib/audit';
import { generateQrSvg } from '../../lib/qr';
import { generateCertificatePdf } from '../../lib/pdf';
import { authenticate } from '../../middleware/auth.middleware';
import { requirePermission, requireRoles } from '../../middleware/rbac.middleware';
import { validateBody } from '../../middleware/validate.middleware';

export const certificatesRouter = Router();
export const publicVerifyRouter = Router();

const requestCertSchema = z.object({
  enrollmentId: z.string().min(1),
  notes: z.string().trim().max(500).optional()
});

const reviewCertSchema = z.object({
  decision: z.enum(['APPROVE', 'REJECT']),
  rejectionReason: z.string().trim().max(1000).optional()
});

const revokeCertSchema = z.object({
  reason: z.string().trim().min(5, 'Revocation reason is required').max(500)
});

// PUBLIC QR / Certificate Verification Endpoint (no sensitive personal info returned)
publicVerifyRouter.get('/:code', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const code = req.params.code.trim();

    const qr = await prisma.qrCodeRecord.findUnique({
      where: { token: code },
      include: {
        student: { include: { user: { select: { fullName: true } } } },
        certificate: {
          include: {
            course: { select: { title: true, code: true, durationHours: true } }
          }
        }
      }
    });

    if (qr) {
      if (!qr.isActive) {
        res.status(200).json({
          success: true,
          data: {
            verified: false,
            type: qr.type,
            status: 'INACTIVE',
            message: 'This QR code has been replaced or deactivated.'
          }
        });
        return;
      }

      if (qr.type === 'CERTIFICATE_VERIFICATION' && qr.certificate) {
        res.json({
          success: true,
          data: {
            verified: qr.certificate.status === 'ACTIVE',
            type: 'CERTIFICATE_VERIFICATION',
            status: qr.certificate.status,
            certificateNumber: qr.certificate.certificateNumber,
            studentName: qr.student.user.fullName,
            studentCode: qr.student.studentCode,
            courseTitle: qr.certificate.course.title,
            courseCode: qr.certificate.course.code,
            durationHours: qr.certificate.course.durationHours,
            issuedAt: qr.certificate.issuedAt,
            revokedReason: qr.certificate.revokedReason
          }
        });
        return;
      }

      res.json({
        success: true,
        data: {
          verified: true,
          type: 'STUDENT_IDENTITY',
          status: 'VERIFIED_STUDENT',
          studentName: qr.student.user.fullName,
          studentCode: qr.student.studentCode,
          cohortName: qr.student.cohortName,
          token: qr.token
        }
      });
      return;
    }

    const cert = await prisma.certificate.findUnique({
      where: { certificateNumber: code },
      include: {
        student: { include: { user: { select: { fullName: true } } } },
        course: { select: { title: true, code: true, durationHours: true } }
      }
    });

    if (!cert) {
      return next(new AppError('No official certificate or QR record found matching this code.', 404, 'VERIFICATION_NOT_FOUND'));
    }

    res.json({
      success: true,
      data: {
        verified: cert.status === 'ACTIVE',
        type: 'CERTIFICATE_VERIFICATION',
        status: cert.status,
        certificateNumber: cert.certificateNumber,
        studentName: cert.student.user.fullName,
        studentCode: cert.student.studentCode,
        courseTitle: cert.course.title,
        courseCode: cert.course.code,
        durationHours: cert.course.durationHours,
        issuedAt: cert.issuedAt,
        revokedReason: cert.revokedReason
      }
    });
  } catch (err) {
    next(err);
  }
});

certificatesRouter.use(authenticate);

// Student: View enrollment eligibility, certificate requests, and issued certificates
certificatesRouter.get('/my', requireRoles('STUDENT'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const studentId = req.user!.studentProfileId!;

    const enrollments = await prisma.studentEnrollment.findMany({
      where: { studentId },
      include: {
        course: {
          include: { _count: { select: { modules: true } } }
        },
        certificateRequest: {
          include: {
            certificate: {
              include: { qrCode: true }
            }
          }
        }
      },
      orderBy: { enrolledAt: 'desc' }
    });

    const formatted = await Promise.all(
      enrollments.map(async (e) => {
        const completedCount = await prisma.learningProgress.count({
          where: { enrollmentId: e.id, status: 'COMPLETED' }
        });
        const totalModules = e.course._count.modules;
        const meetsModules = totalModules > 0 && completedCount >= e.course.minModulesRequired && completedCount >= totalModules;
        const derivedStatus = e.certificateRequest?.status || (meetsModules ? 'ELIGIBLE' : 'NOT_ELIGIBLE');

        return {
          enrollmentId: e.id,
          course: {
            id: e.course.id,
            code: e.course.code,
            title: e.course.title,
            minModulesRequired: e.course.minModulesRequired,
            totalModules
          },
          completedModules: completedCount,
          overallProgressPct: e.overallProgressPct,
          status: derivedStatus,
          request: e.certificateRequest
        };
      })
    );

    res.json({ success: true, data: formatted });
  } catch (err) {
    next(err);
  }
});

// Student: Request Certificate Verification (NEVER auto-issues; goes to PENDING_VERIFICATION)
certificatesRouter.post(
  '/request',
  requireRoles('STUDENT'),
  validateBody(requestCertSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const studentId = req.user!.studentProfileId!;
      const enrollment = await prisma.studentEnrollment.findUnique({
        where: { id: req.body.enrollmentId },
        include: { course: true, certificateRequest: true }
      });

      if (!enrollment || enrollment.studentId !== studentId) {
        return next(new AppError('Enrollment record not found.', 404, 'NOT_FOUND'));
      }

      const totalModules = await prisma.learningModule.count({
        where: { courseId: enrollment.courseId, isPublished: true }
      });
      const completedModules = await prisma.learningProgress.count({
        where: { enrollmentId: enrollment.id, status: 'COMPLETED' }
      });

      if (totalModules === 0 || completedModules < Math.max(totalModules, enrollment.course.minModulesRequired)) {
        return next(
          new AppError(
            `You must complete all ${totalModules} published learning modules before requesting certificate verification.`,
            400,
            'NOT_ELIGIBLE'
          )
        );
      }

      if (enrollment.certificateRequest?.status === 'PENDING_VERIFICATION') {
        return next(new AppError('A verification request is already pending admin review.', 409, 'ALREADY_PENDING'));
      }
      if (enrollment.certificateRequest?.status === 'CERTIFICATE_ISSUED' || enrollment.certificateRequest?.status === 'APPROVED') {
        return next(new AppError('Your certificate for this course has already been approved.', 409, 'ALREADY_APPROVED'));
      }

      const certReq = await prisma.certificateRequest.upsert({
        where: { enrollmentId: enrollment.id },
        update: {
          status: 'PENDING_VERIFICATION',
          requestedAt: new Date(),
          rejectionReason: null,
          notes: req.body.notes || null,
          eligibilitySnapshot: {
            completedModules,
            totalModules,
            overallProgressPct: enrollment.overallProgressPct
          }
        },
        create: {
          enrollmentId: enrollment.id,
          studentId,
          courseId: enrollment.courseId,
          status: 'PENDING_VERIFICATION',
          requestedAt: new Date(),
          notes: req.body.notes || null,
          eligibilitySnapshot: {
            completedModules,
            totalModules,
            overallProgressPct: enrollment.overallProgressPct
          }
        }
      });

      // Notify admins
      const admins = await prisma.user.findMany({
        where: { role: { code: { in: ['ADMIN', 'SUPER_ADMIN'] } }, isActive: true },
        select: { id: true }
      });
      if (admins.length > 0) {
        await prisma.notification.createMany({
          data: admins.map((a) => ({
            userId: a.id,
            title: 'Certificate Verification Requested',
            message: `${req.user!.fullName} requested certificate verification for ${enrollment.course.title}.`,
            type: 'CERTIFICATE_REQUEST',
            metadata: { requestId: certReq.id }
          }))
        });
      }

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'CERTIFICATE_VERIFICATION_REQUESTED',
        entityType: 'CERTIFICATE_REQUEST',
        entityId: certReq.id,
        ipAddress: req.ip,
        details: { courseId: enrollment.courseId }
      });

      res.status(201).json({ success: true, data: certReq });
    } catch (err) {
      next(err);
    }
  }
);

// Admin / Super Admin: List all certificate requests
certificatesRouter.get(
  '/requests',
  requireRoles('ADMIN', 'SUPER_ADMIN'),
  requirePermission('REVIEW_CERTIFICATES'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const statusFilter = typeof req.query.status === 'string' ? req.query.status : undefined;
      const requests = await prisma.certificateRequest.findMany({
        where: statusFilter ? { status: statusFilter as never } : {},
        include: {
          student: { include: { user: { select: { id: true, fullName: true, email: true } } } },
          course: { select: { id: true, code: true, title: true, minModulesRequired: true } },
          enrollment: true,
          reviewedBy: { select: { fullName: true, email: true } },
          certificate: { include: { qrCode: true } }
        },
        orderBy: [{ requestedAt: 'desc' }, { updatedAt: 'desc' }]
      });

      res.json({ success: true, data: requests });
    } catch (err) {
      next(err);
    }
  }
);

// Admin / Super Admin: Approve (generates PDF + QR) or Reject (requires reason)
certificatesRouter.post(
  '/requests/:id/review',
  requireRoles('ADMIN', 'SUPER_ADMIN'),
  requirePermission('REVIEW_CERTIFICATES'),
  validateBody(reviewCertSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const certReq = await prisma.certificateRequest.findUnique({
        where: { id: req.params.id },
        include: {
          student: { include: { user: true } },
          course: true,
          certificate: true
        }
      });

      if (!certReq) return next(new AppError('Certificate request not found.', 404, 'NOT_FOUND'));

      if (req.body.decision === 'REJECT') {
        const reason = req.body.rejectionReason?.trim();
        if (!reason || reason.length < 3) {
          return next(new AppError('A rejection reason is required when rejecting a certificate request.', 400, 'REASON_REQUIRED'));
        }

        const updated = await prisma.certificateRequest.update({
          where: { id: certReq.id },
          data: {
            status: 'REJECTED',
            reviewedById: req.user!.id,
            reviewedAt: new Date(),
            rejectionReason: reason
          }
        });

        await prisma.notification.create({
          data: {
            userId: certReq.student.userId,
            title: 'Certificate Request Rejected',
            message: `Your certificate request for "${certReq.course.title}" was rejected. Reason: ${reason}`,
            type: 'CERTIFICATE_DECISION',
            metadata: { requestId: certReq.id }
          }
        });

        await recordAuditLog({
          actorId: req.user!.id,
          action: 'CERTIFICATE_REQUEST_REJECTED',
          entityType: 'CERTIFICATE_REQUEST',
          entityId: certReq.id,
          ipAddress: req.ip,
          details: { reason }
        });

        res.json({ success: true, data: updated });
        return;
      }

      // APPROVE & Generate Official PDF + QR Verification Token
      if (certReq.certificate) {
        return next(new AppError('Certificate has already been generated for this request.', 409, 'ALREADY_ISSUED'));
      }

      const template =
        (await prisma.certificateTemplate.findFirst({ where: { isActive: true } })) ||
        (await prisma.certificateTemplate.create({
          data: {
            name: 'Default Official Template'
          }
        }));

      const certificateNumber = `CERT-${new Date().getFullYear()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      const qrToken = `CERT-QR-${crypto.randomBytes(10).toString('hex').toUpperCase()}`;
      const verificationUrl = `${env.studentFrontendUrl}/verify/${qrToken}`;
      const pdfFileName = `${certificateNumber}.pdf`;
      const pdfPath = path.join(env.certificatesDir, pdfFileName);
      const issueDate = new Date();

      await generateCertificatePdf({
        certificateNumber,
        studentName: certReq.student.user.fullName,
        studentEmail: certReq.student.user.email,
        studentCode: certReq.student.studentCode,
        courseTitle: certReq.course.title,
        courseCode: certReq.course.code,
        issueDate,
        headerTitle: template.headerTitle,
        subtitle: template.subtitle,
        signerName: template.signerName,
        signerTitle: template.signerTitle,
        accentColor: template.accentColor,
        footerText: template.footerText,
        verificationUrl,
        outputPath: pdfPath
      });

      const issued = await prisma.$transaction(async (tx) => {
        const certificate = await tx.certificate.create({
          data: {
            certificateNumber,
            requestId: certReq.id,
            studentId: certReq.studentId,
            courseId: certReq.courseId,
            templateId: template.id,
            issuedById: req.user!.id,
            pdfPath,
            status: 'ACTIVE',
            issuedAt: issueDate
          }
        });

        await tx.qrCodeRecord.create({
          data: {
            token: qrToken,
            type: 'CERTIFICATE_VERIFICATION',
            studentId: certReq.studentId,
            certificateId: certificate.id,
            payloadUrl: verificationUrl,
            generatedById: req.user!.id
          }
        });

        await tx.certificateRequest.update({
          where: { id: certReq.id },
          data: {
            status: 'CERTIFICATE_ISSUED',
            reviewedById: req.user!.id,
            reviewedAt: issueDate,
            rejectionReason: null
          }
        });

        await tx.notification.create({
          data: {
            userId: certReq.student.userId,
            title: 'Certificate Approved & Issued',
            message: `Congratulations! Your certificate (${certificateNumber}) for "${certReq.course.title}" has been approved and is ready to download.`,
            type: 'CERTIFICATE_DECISION',
            metadata: { certificateId: certificate.id, certificateNumber }
          }
        });

        return certificate;
      });

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'CERTIFICATE_APPROVED_AND_ISSUED',
        entityType: 'CERTIFICATE',
        entityId: issued.id,
        ipAddress: req.ip,
        details: { certificateNumber, studentId: certReq.studentId, courseId: certReq.courseId }
      });

      res.json({ success: true, data: issued });
    } catch (err) {
      next(err);
    }
  }
);

// Download Certificate PDF securely
certificatesRouter.get('/:id/download', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const cert = await prisma.certificate.findUnique({ where: { id: req.params.id } });
    if (!cert) return next(new AppError('Certificate not found.', 404, 'NOT_FOUND'));

    if (req.user!.role === 'STUDENT' && cert.studentId !== req.user!.studentProfileId) {
      return next(new AppError('You are only permitted to download your own certificates.', 403, 'FORBIDDEN'));
    }

    if (!fs.existsSync(cert.pdfPath)) {
      return next(new AppError('Certificate PDF file missing on server.', 404, 'FILE_MISSING'));
    }

    res.download(cert.pdfPath, `${cert.certificateNumber}.pdf`);
  } catch (err) {
    next(err);
  }
});

// Admin / Super Admin: Revoke an issued certificate
certificatesRouter.post(
  '/:id/revoke',
  requireRoles('ADMIN', 'SUPER_ADMIN'),
  requirePermission('REVIEW_CERTIFICATES'),
  validateBody(revokeCertSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const cert = await prisma.certificate.findUnique({ where: { id: req.params.id } });
      if (!cert) return next(new AppError('Certificate not found', 404, 'NOT_FOUND'));

      const updated = await prisma.certificate.update({
        where: { id: cert.id },
        data: { status: 'REVOKED', revokedReason: req.body.reason, revokedAt: new Date() }
      });

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'CERTIFICATE_REVOKED',
        entityType: 'CERTIFICATE',
        entityId: cert.id,
        ipAddress: req.ip,
        details: { reason: req.body.reason }
      });

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

// Student: View own QR codes (identity + any issued certificate QRs) with SVG rendering
certificatesRouter.get('/qr/my', requireRoles('STUDENT'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const studentId = req.user!.studentProfileId!;
    const qrs = await prisma.qrCodeRecord.findMany({
      where: { studentId, isActive: true },
      include: {
        certificate: { include: { course: { select: { title: true, code: true } } } }
      },
      orderBy: { createdAt: 'desc' }
    });

    const data = qrs.map((q) => ({
      ...q,
      svg: generateQrSvg(q.payloadUrl, 240)
    }));

    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

// Admin / Super Admin: List student QR codes
certificatesRouter.get(
  '/qr/students',
  requireRoles('ADMIN', 'SUPER_ADMIN'),
  requirePermission('GENERATE_QR'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const students = await prisma.studentProfile.findMany({
        include: {
          user: { select: { id: true, fullName: true, email: true } },
          qrCodes: { where: { isActive: true }, orderBy: { createdAt: 'desc' } }
        },
        orderBy: { createdAt: 'desc' }
      });

      const withSvg = students.map((s) => ({
        ...s,
        qrCodes: s.qrCodes.map((q) => ({ ...q, svg: generateQrSvg(q.payloadUrl, 180) }))
      }));
      res.json({ success: true, data: withSvg });
    } catch (err) {
      next(err);
    }
  }
);

// Admin / Super Admin: Generate or Regenerate Student QR code
certificatesRouter.post(
  '/qr/students/:studentId/regenerate',
  requireRoles('ADMIN', 'SUPER_ADMIN'),
  requirePermission('GENERATE_QR'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const student = await prisma.studentProfile.findUnique({ where: { id: req.params.studentId } });
      if (!student) return next(new AppError('Student record not found.', 404, 'NOT_FOUND'));

      const previousCount = await prisma.qrCodeRecord.count({
        where: { studentId: student.id, type: 'STUDENT_IDENTITY' }
      });

      const token = 'STU-QR-' + crypto.randomBytes(8).toString('hex').toUpperCase();
      const payloadUrl = `${env.studentFrontendUrl}/verify/${token}`;

      const qr = await prisma.$transaction(async (tx) => {
        await tx.qrCodeRecord.updateMany({
          where: { studentId: student.id, type: 'STUDENT_IDENTITY', isActive: true },
          data: { isActive: false }
        });

        return tx.qrCodeRecord.create({
          data: {
            token,
            type: 'STUDENT_IDENTITY',
            studentId: student.id,
            payloadUrl,
            regeneratedCount: previousCount,
            generatedById: req.user!.id
          }
        });
      });

      await prisma.notification.create({
        data: {
          userId: student.userId,
          title: 'QR Code Updated',
          message: 'Your official SmartLMS student verification QR code has been regenerated by an administrator.',
          type: 'QR_CODE'
        }
      });

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'STUDENT_QR_REGENERATED',
        entityType: 'QR_CODE',
        entityId: qr.id,
        ipAddress: req.ip,
        details: { studentId: student.id, token }
      });

      res.status(201).json({ success: true, data: { ...qr, svg: generateQrSvg(qr.payloadUrl, 240) } });
    } catch (err) {
      next(err);
    }
  }
);
