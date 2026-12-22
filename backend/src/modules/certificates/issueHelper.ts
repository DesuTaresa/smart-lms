import crypto from 'crypto';
import path from 'path';
import { Prisma } from '@prisma/client';
import { env } from '../../config/env';
import { prisma } from '../../lib/prisma';
import { generateCertificatePdf } from '../../lib/pdf';
import { recordAuditLog } from '../../lib/audit';

export interface CertificateReadinessInput {
  certificateAutoIssue: boolean;
  lessonsCompleted: number;
  lessonsTotal: number;
  lessonQuizzesPassed: number;
  lessonQuizzesTotal: number;
  requireFinalExamForCertificate: boolean;
  finalExamPassed: boolean;
  requireProjectForCertificate: boolean;
  projectExists: boolean;
  projectAssigned: boolean;
  projectSubmitted: boolean;
  projectApproved: boolean;
  projectStatus?: string | null;
}

export interface CertificateReadinessResult {
  lessonsDone: boolean;
  lessonsCompleted: number;
  lessonsTotal: number;
  lessonQuizzesDone: boolean;
  lessonQuizzesPassed: number;
  lessonQuizzesTotal: number;
  finalExamRequired: boolean;
  finalExamDone: boolean;
  finalExamPassed: boolean;
  projectRequired: boolean;
  projectAssigned: boolean;
  projectSubmitted: boolean;
  projectApproved: boolean;
  projectStatus: string | null;
  readyForProjectAssignment: boolean;
  eligibleForCertificate: boolean;
  missingRequirements: string[];
}

/**
 * Pure 6-condition eligibility evaluator.
 * Completing lessons & quizzes alone NEVER grants a certificate when final exam or practical project is required.
 */
export function evaluateCertificateConditions(input: CertificateReadinessInput): CertificateReadinessResult {
  const missingRequirements: string[] = [];

  const lessonsDone = input.lessonsTotal > 0 && input.lessonsCompleted >= input.lessonsTotal;
  if (!lessonsDone) {
    if (input.lessonsTotal === 0) {
      missingRequirements.push('No published lessons exist for this course yet.');
    } else {
      missingRequirements.push(`Complete all mandatory lessons (${input.lessonsCompleted}/${input.lessonsTotal}).`);
    }
  }

  const lessonQuizzesDone = input.lessonQuizzesPassed >= input.lessonQuizzesTotal;
  if (!lessonQuizzesDone) {
    missingRequirements.push(`Pass all required lesson quizzes (${input.lessonQuizzesPassed}/${input.lessonQuizzesTotal}).`);
  }

  const finalExamDone = !input.requireFinalExamForCertificate || input.finalExamPassed;
  if (!finalExamDone) {
    missingRequirements.push('Pass the course Final Examination.');
  }

  const readyForProjectAssignment = lessonsDone && lessonQuizzesDone && finalExamDone;

  let projectDone = true;
  if (input.requireProjectForCertificate) {
    projectDone = input.projectApproved;
    if (!input.projectExists) {
      missingRequirements.push('Practical final project is being configured by the administrator.');
    } else if (!input.projectAssigned) {
      missingRequirements.push('Complete lessons, quizzes, and final exam to unlock your assigned practical final project.');
    } else if (!input.projectSubmitted) {
      missingRequirements.push('Submit your assigned practical final project.');
    } else if (!input.projectApproved) {
      missingRequirements.push(
        input.projectStatus === 'NEEDS_REVISION'
          ? 'Revise and resubmit your practical final project based on reviewer feedback.'
          : input.projectStatus === 'REJECTED'
          ? 'Your project submission was rejected. Address missing requirements and resubmit.'
          : 'Await Trainer/Administrator review and approval of your submitted practical final project.'
      );
    }
  }

  const eligibleForCertificate =
    lessonsDone && lessonQuizzesDone && finalExamDone && (!input.requireProjectForCertificate || (input.projectExists && projectDone));

  return {
    lessonsDone,
    lessonsCompleted: input.lessonsCompleted,
    lessonsTotal: input.lessonsTotal,
    lessonQuizzesDone,
    lessonQuizzesPassed: input.lessonQuizzesPassed,
    lessonQuizzesTotal: input.lessonQuizzesTotal,
    finalExamRequired: input.requireFinalExamForCertificate,
    finalExamDone,
    finalExamPassed: input.finalExamPassed,
    projectRequired: input.requireProjectForCertificate,
    projectAssigned: input.projectAssigned,
    projectSubmitted: input.projectSubmitted,
    projectApproved: input.projectApproved,
    projectStatus: input.projectStatus || null,
    readyForProjectAssignment,
    eligibleForCertificate,
    missingRequirements
  };
}

export async function awardAchievementIfEligible(studentId: string, achievementCode: string): Promise<void> {
  const ach = await prisma.achievement.findUnique({ where: { code: achievementCode } });
  if (!ach) return;
  await prisma.studentAchievement.upsert({
    where: { studentId_achievementId: { studentId, achievementId: ach.id } },
    update: {},
    create: { studentId, achievementId: ach.id }
  });
}

export async function getCertificateReadiness(studentId: string, courseId: string): Promise<CertificateReadinessResult & { projectTitle: string | null; projectId: string | null; assignmentId: string | null; certificateId: string | null; certificateNumber: string | null }> {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    include: { project: true }
  });
  if (!course) {
    return {
      ...evaluateCertificateConditions({
        certificateAutoIssue: false,
        lessonsCompleted: 0,
        lessonsTotal: 0,
        lessonQuizzesPassed: 0,
        lessonQuizzesTotal: 0,
        requireFinalExamForCertificate: true,
        finalExamPassed: false,
        requireProjectForCertificate: true,
        projectExists: false,
        projectAssigned: false,
        projectSubmitted: false,
        projectApproved: false
      }),
      projectTitle: null,
      projectId: null,
      assignmentId: null,
      certificateId: null,
      certificateNumber: null
    };
  }

  const [lessons, quizzes, assignment, existingCert] = await Promise.all([
    prisma.lesson.findMany({
      where: { module: { courseId }, isPublished: true },
      select: { id: true }
    }),
    prisma.quiz.findMany({
      where: { courseId, status: 'PUBLISHED' },
      select: { id: true, isFinalExam: true }
    }),
    course.project
      ? prisma.projectAssignment.findUnique({
          where: { projectId_studentId: { projectId: course.project.id, studentId } },
          include: { submissions: { orderBy: { submittedAt: 'desc' }, take: 1 } }
        })
      : Promise.resolve(null),
    prisma.certificate.findFirst({
      where: { studentId, courseId, status: 'ACTIVE' },
      select: { id: true, certificateNumber: true }
    })
  ]);

  const completedLessons =
    lessons.length > 0
      ? await prisma.lessonProgress.count({
          where: { studentId, courseId, completed: true, lessonId: { in: lessons.map((l) => l.id) } }
        })
      : 0;

  const lessonQuizzes = quizzes.filter((q) => !q.isFinalExam);
  const finalExams = quizzes.filter((q) => q.isFinalExam);

  const passedQuizIds = new Set(
    (
      await prisma.quizAttempt.findMany({
        where: { studentId, passed: true, quizId: { in: quizzes.map((q) => q.id) } },
        select: { quizId: true }
      })
    ).map((a) => a.quizId)
  );

  const lessonQuizzesPassed = lessonQuizzes.filter((q) => passedQuizIds.has(q.id)).length;
  const finalExamPassed =
    finalExams.length === 0 ? true : finalExams.some((q) => passedQuizIds.has(q.id));

  const projectSubmitted = Boolean(assignment && assignment.submissions.length > 0);
  const projectApproved = Boolean(assignment && assignment.status === 'APPROVED');

  const evaluated = evaluateCertificateConditions({
    certificateAutoIssue: course.certificateAutoIssue,
    lessonsCompleted: completedLessons,
    lessonsTotal: lessons.length,
    lessonQuizzesPassed,
    lessonQuizzesTotal: lessonQuizzes.length,
    requireFinalExamForCertificate: course.requireFinalExamForCertificate,
    finalExamPassed,
    requireProjectForCertificate: course.requireProjectForCertificate,
    projectExists: Boolean(course.project && course.project.isPublished),
    projectAssigned: Boolean(assignment),
    projectSubmitted,
    projectApproved,
    projectStatus: assignment?.status || null
  });

  return {
    ...evaluated,
    projectTitle: course.project?.title || null,
    projectId: course.project?.id || null,
    assignmentId: assignment?.id || null,
    certificateId: existingCert?.id || null,
    certificateNumber: existingCert?.certificateNumber || null
  };
}

/**
 * Automatically assigns the course's practical Final Project once a student finishes
 * required lessons, lesson quizzes, and the Final Examination.
 */
export async function assignProjectIfCourseReady(studentId: string, courseId: string): Promise<{ assigned: boolean; assignmentId?: string }> {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    include: { project: true }
  });
  if (!course || !course.project || !course.project.isPublished) return { assigned: false };

  const existing = await prisma.projectAssignment.findUnique({
    where: { projectId_studentId: { projectId: course.project.id, studentId } }
  });
  if (existing) return { assigned: false, assignmentId: existing.id };

  const readiness = await getCertificateReadiness(studentId, courseId);
  if (!readiness.readyForProjectAssignment) return { assigned: false };

  const dueAt = course.project.deadlineDays
    ? new Date(Date.now() + course.project.deadlineDays * 24 * 60 * 60 * 1000)
    : null;

  const assignment = await prisma.projectAssignment.create({
    data: {
      projectId: course.project.id,
      studentId,
      courseId,
      status: 'ASSIGNED',
      dueAt
    }
  });

  const student = await prisma.studentProfile.findUnique({ where: { id: studentId }, select: { userId: true } });
  if (student) {
    await prisma.notification.create({
      data: {
        userId: student.userId,
        title: 'Final Practical Project Assigned',
        message: `Great progress in "${course.title}"! Your practical final project "${course.project.title}" has been assigned. Submit and pass project evaluation to unlock your certificate.`,
        type: 'PROJECT_ASSIGNED',
        metadata: { courseId, assignmentId: assignment.id, projectId: course.project.id }
      }
    });
    await recordAuditLog({
      actorId: student.userId,
      action: 'PROJECT_AUTO_ASSIGNED',
      entityType: 'PROJECT_ASSIGNMENT',
      entityId: assignment.id,
      details: { courseId, projectId: course.project.id }
    });
  }

  return { assigned: true, assignmentId: assignment.id };
}

/**
 * Generates an official PDF certificate + verification QR record for a completed course enrollment.
 * Reused safely by BOTH automatic 6-condition completion and Administrator manual approvals.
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
      data: { name: 'Official SmartLMS Certificate', signerName: 'Desalegn Taresa', signerTitle: 'Platform Administrator, SmartLMS' }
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
 * Checks ALL 6 certificate eligibility requirements:
 * 1) All mandatory lessons completed
 * 2) All required lesson quizzes passed
 * 3) Final course examination passed (when required)
 * 4) Practical final project auto-assigned & submitted (when required)
 * 5) Project evaluation passed / APPROVED (when required)
 * 6) Course auto-issue enabled
 */
export async function checkAndAutoIssueCertificate(studentId: string, courseId: string): Promise<boolean> {
  const enrollment = await prisma.studentEnrollment.findUnique({
    where: { studentId_courseId: { studentId, courseId } },
    include: { course: true, certificateRequest: { include: { certificate: true } } }
  });
  if (!enrollment) return false;
  if (enrollment.certificateRequest?.certificate) return true;

  // Step 1: auto-assign the practical final project as soon as lessons + quizzes + final exam pass
  await assignProjectIfCourseReady(studentId, courseId);

  // Step 2: evaluate full 6-condition eligibility checklist
  const readiness = await getCertificateReadiness(studentId, courseId);

  // Keep certificate request snapshot updated transparently even when awaiting project approval
  if (readiness.readyForProjectAssignment && !readiness.eligibleForCertificate) {
    await prisma.certificateRequest.upsert({
      where: { enrollmentId: enrollment.id },
      update: {
        status: readiness.projectSubmitted ? 'PENDING_VERIFICATION' : 'NOT_ELIGIBLE',
        eligibilitySnapshot: readiness as unknown as Prisma.InputJsonValue
      },
      create: {
        enrollmentId: enrollment.id,
        studentId,
        courseId,
        status: readiness.projectSubmitted ? 'PENDING_VERIFICATION' : 'NOT_ELIGIBLE',
        eligibilitySnapshot: readiness as unknown as Prisma.InputJsonValue
      }
    });
    return false;
  }

  if (!enrollment.course.certificateAutoIssue || !readiness.eligibleForCertificate) {
    return false;
  }

  await prisma.studentEnrollment.update({
    where: { id: enrollment.id },
    data: { status: 'COMPLETED', overallProgressPct: 100, completedAt: new Date() }
  });

  await issueCertificateForEnrollment({
    enrollmentId: enrollment.id,
    reasonAction: 'CERTIFICATE_AUTO_ISSUED_ON_FULL_COMPLETION'
  });

  return true;
}
