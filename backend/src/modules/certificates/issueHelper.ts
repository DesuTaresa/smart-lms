import crypto from 'crypto';
import path from 'path';
import { env } from '../../config/env';
import { prisma } from '../../lib/prisma';
import { generateCertificatePdf } from '../../lib/pdf';
import { recordAuditLog } from '../../lib/audit';

export async function awardAchievementIfEligible(studentId: string, achievementCode: string): Promise<void> {
  const ach = await prisma.achievement.findUnique({ where: { code: achievementCode } });
  if (!ach) return;
  await prisma.studentAchievement.upsert({
    where: { studentId_achievementId: { studentId, achievementId: ach.id } },
    update: {},
    create: { studentId, achievementId: ach.id }
  });
}

/**
 * Generates an official PDF certificate + verification QR record for a completed course enrollment.
 * Reused safely by BOTH automatic course/exam completion and Administrator manual approvals.
 */
export async function issueCertificateForEnrollment(input: {
  enrollmentId: string;
  issuedById?: string | null;
  reasonAction?: string;
}) {
  const enrollment = await prisma.studentEnrollment.findUnique({
    where: { id: input.enrollmentId },
    include: {
      student: { include: { user: true } },
      course: true,
      certificateRequest: { include: { certificate: true } }
    }
  });

  if (!enrollment) throw new Error('Enrollment not found');
  if (enrollment.certificateRequest?.certificate) {
    return enrollment.certificateRequest.certificate;
  }

  const certRequest =
    enrollment.certificateRequest ||
    (await prisma.certificateRequest.create({
      data: {
        enrollmentId: enrollment.id,
        studentId: enrollment.studentId,
        courseId: enrollment.courseId,
        status: 'APPROVED',
        requestedAt: new Date()
      }
    }));

  const template =
    (await prisma.certificateTemplate.findFirst({ where: { isActive: true } })) ||
    (await prisma.certificateTemplate.create({
      data: { name: 'Official SmartLMS Certificate', signerName: 'Desalegn Taresa' }
    }));

  const certificateNumber = `CERT-${new Date().getFullYear()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const qrToken = `CERT-QR-${crypto.randomBytes(10).toString('hex').toUpperCase()}`;
  const verificationUrl = `${env.studentFrontendUrl}/verify/${qrToken}`;
  const pdfPath = path.join(env.certificatesDir, `${certificateNumber}.pdf`);
  const issueDate = new Date();

  await generateCertificatePdf({
    certificateNumber,
    studentName: enrollment.student.user.fullName,
    studentEmail: enrollment.student.user.email,
    studentCode: enrollment.student.studentCode,
    courseTitle: enrollment.course.title,
    courseCode: enrollment.course.code,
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
        requestId: certRequest.id,
        studentId: enrollment.studentId,
        courseId: enrollment.courseId,
        templateId: template.id,
        issuedById: input.issuedById || null,
        pdfPath,
        status: 'ACTIVE',
        issuedAt: issueDate
      }
    });

    await tx.qrCodeRecord.create({
      data: {
        token: qrToken,
        type: 'CERTIFICATE_VERIFICATION',
        studentId: enrollment.studentId,
        certificateId: certificate.id,
        payloadUrl: verificationUrl,
        generatedById: input.issuedById || null
      }
    });

    await tx.certificateRequest.update({
      where: { id: certRequest.id },
      data: {
        status: 'CERTIFICATE_ISSUED',
        reviewedById: input.issuedById || null,
        reviewedAt: issueDate,
        rejectionReason: null
      }
    });

    await tx.notification.create({
      data: {
        userId: enrollment.student.userId,
        title: 'Certificate Issued',
        message: `Congratulations! Your certificate (${certificateNumber}) for "${enrollment.course.title}" is now ready for PDF download.`,
        type: 'CERTIFICATE_ISSUED',
        metadata: { certificateId: certificate.id, certificateNumber }
      }
    });

    return certificate;
  });

  await awardAchievementIfEligible(enrollment.studentId, 'COURSE_GRADUATE');

  await recordAuditLog({
    actorId: input.issuedById || enrollment.student.userId,
    action: input.reasonAction || 'CERTIFICATE_ISSUED',
    entityType: 'CERTIFICATE',
    entityId: issued.id,
    details: { certificateNumber, courseId: enrollment.courseId, studentId: enrollment.studentId }
  });

  return issued;
}

/**
 * Checks whether a student has completed all required lessons, passed all lesson quizzes,
 * and passed the course Final Examination — and automatically generates their PDF+QR certificate!
 */
export async function checkAndAutoIssueCertificate(studentId: string, courseId: string): Promise<boolean> {
  const enrollment = await prisma.studentEnrollment.findUnique({
    where: { studentId_courseId: { studentId, courseId } },
    include: { course: true, certificateRequest: { include: { certificate: true } } }
  });
  if (!enrollment || !enrollment.course.certificateAutoIssue) return false;
  if (enrollment.certificateRequest?.certificate) return true;

  const lessons = await prisma.lesson.findMany({
    where: { module: { courseId }, isPublished: true },
    select: { id: true }
  });
  if (lessons.length === 0) return false;

  const completedLessons = await prisma.lessonProgress.count({
    where: { studentId, courseId, completed: true }
  });
  if (completedLessons < lessons.length) return false;

  const quizzes = await prisma.quiz.findMany({
    where: { courseId, status: 'PUBLISHED' },
    select: { id: true }
  });

  for (const q of quizzes) {
    const passedAttempt = await prisma.quizAttempt.findFirst({
      where: { quizId: q.id, studentId, passed: true }
    });
    if (!passedAttempt) return false;
  }

  await prisma.studentEnrollment.update({
    where: { id: enrollment.id },
    data: { status: 'COMPLETED', overallProgressPct: 100, completedAt: new Date() }
  });

  await issueCertificateForEnrollment({
    enrollmentId: enrollment.id,
    reasonAction: 'CERTIFICATE_AUTO_ISSUED_ON_COMPLETION'
  });

  return true;
}
