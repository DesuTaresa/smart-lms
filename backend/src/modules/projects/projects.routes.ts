import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { env } from '../../config/env';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../lib/errors';
import { recordAuditLog } from '../../lib/audit';
import { executeInIsolatedSandbox, SupportedSandboxLanguage } from '../../lib/sandbox';
import { checkAndAutoIssueCertificate } from '../certificates/issueHelper';
import { authenticate } from '../../middleware/auth.middleware';
import { requireRoles } from '../../middleware/rbac.middleware';
import { validateBody } from '../../middleware/validate.middleware';

export const projectsRouter = Router();
projectsRouter.use(authenticate);

export const ALLOWED_PROJECT_EXTENSIONS = new Set([
  '.zip',
  '.pdf',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.txt',
  '.md',
  '.js',
  '.ts',
  '.jsx',
  '.tsx',
  '.py',
  '.c',
  '.cpp',
  '.h',
  '.java',
  '.php',
  '.sql',
  '.html',
  '.css',
  '.json'
]);

const MAX_PROJECT_FILE_BYTES = 15 * 1024 * 1024;
const SANDBOX_LANGS = new Set<SupportedSandboxLanguage>(['python', 'javascript', 'c', 'cpp', 'java', 'php']);

export function validateProjectUpload(fileName: string, byteLength: number): { valid: boolean; ext: string; error?: string } {
  const safeBase = path.basename(fileName);
  const ext = path.extname(safeBase).toLowerCase();
  if (!ALLOWED_PROJECT_EXTENSIONS.has(ext)) {
    return {
      valid: false,
      ext,
      error: `Unsupported file type "${ext || 'none'}". Allowed: ZIP, PDF, screenshots (PNG/JPG/WEBP), and source code files.`
    };
  }
  if (byteLength <= 0 || byteLength > MAX_PROJECT_FILE_BYTES) {
    return {
      valid: false,
      ext,
      error: 'Each uploaded project file must be between 1 byte and 15 MB.'
    };
  }
  return { valid: true, ext };
}

const attachmentSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  mimeType: z.string().trim().min(1).max(120),
  contentBase64: z.string().min(1)
});

const submitProjectSchema = z.object({
  repoUrl: z.string().trim().url('Must be a valid http/https URL').optional().or(z.literal('')),
  liveUrl: z.string().trim().url('Must be a valid http/https URL').optional().or(z.literal('')),
  notes: z.string().trim().max(4000).optional(),
  codeSnippet: z.string().max(32000).optional(),
  codeLanguage: z.enum(['html', 'css', 'javascript', 'python', 'c', 'cpp', 'java', 'php', 'sql', 'text']).optional(),
  attachments: z.array(attachmentSchema).max(5).default([])
});

const reviewProjectSchema = z.object({
  decision: z.enum(['APPROVED', 'NEEDS_REVISION', 'REJECTED']),
  scorePct: z.coerce.number().int().min(0).max(100),
  trainerFeedback: z.string().trim().min(5, 'Detailed feedback is required').max(4000),
  missingRequirements: z.array(z.string().trim().min(1)).default([]),
  identifiedErrors: z.array(z.string().trim().min(1)).default([]),
  improvements: z.array(z.string().trim().min(1)).default([])
});

const upsertCourseProjectSchema = z.object({
  title: z.string().trim().min(4).max(180),
  description: z.string().trim().min(10).max(3000),
  objectives: z.array(z.string().trim().min(2)).min(1),
  requiredFeatures: z.array(z.string().trim().min(2)).min(1),
  technicalRequirements: z.array(z.string().trim().min(2)).min(1),
  stepByStepInstructions: z.array(z.string().trim().min(2)).min(1),
  expectedResult: z.string().trim().min(5).max(2000),
  evaluationCriteria: z
    .array(
      z.object({
        name: z.string().trim().min(2),
        weightPct: z.coerce.number().int().min(1).max(100),
        description: z.string().trim().min(2)
      })
    )
    .min(1),
  deadlineDays: z.coerce.number().int().min(1).max(180).nullable().optional(),
  submissionInstructions: z.string().trim().min(5).max(2000),
  passingScorePct: z.coerce.number().int().min(50).max(100).default(70),
  requiresHumanReview: z.boolean().default(true),
  isPublished: z.boolean().default(true)
});

async function runAutomatedProjectCheck(input: {
  autoTestConfig: { language?: string; requiredTokens?: string[]; sampleNote?: string } | null;
  codeSnippet?: string;
  codeLanguage?: string;
  repoUrl?: string;
  liveUrl?: string;
  attachmentNames: string[];
}) {
  const checks: Array<{ name: string; passed: boolean; detail: string }> = [];
  const missingSuggestions: string[] = [];
  const improvements: string[] = [];

  const hasArtifact = Boolean(
    (input.repoUrl && input.repoUrl.length > 0) ||
      (input.liveUrl && input.liveUrl.length > 0) ||
      (input.codeSnippet && input.codeSnippet.trim().length > 0) ||
      input.attachmentNames.length > 0
  );
  checks.push({
    name: 'Submission Artifact Provided',
    passed: hasArtifact,
    detail: hasArtifact ? 'Contains repository/live URL, source code, or uploaded artifacts.' : 'No repository URL, live link, code, or file provided.'
  });

  if (input.repoUrl && /^https?:\/\/(github\.com|gitlab\.com|bitbucket\.org)/i.test(input.repoUrl)) {
    checks.push({ name: 'Source Repository Link', passed: true, detail: `Recognized repository link: ${input.repoUrl}` });
  } else if (!input.repoUrl) {
    improvements.push('Consider adding a GitHub repository URL so reviewers can inspect commit history and folder structure.');
  }

  let sandboxResult: { stdout: string; stderr: string; exitCode: number; timedOut: boolean } | null = null;
  if (input.codeSnippet && input.codeSnippet.trim().length > 0 && input.codeLanguage && SANDBOX_LANGS.has(input.codeLanguage as SupportedSandboxLanguage)) {
    try {
      const exec = await executeInIsolatedSandbox(input.codeLanguage as SupportedSandboxLanguage, input.codeSnippet);
      sandboxResult = {
        stdout: exec.stdout.slice(0, 1500),
        stderr: exec.stderr.slice(0, 1500),
        exitCode: exec.exitCode,
        timedOut: exec.timedOut
      };
      checks.push({
        name: `Isolated Sandbox Run (${input.codeLanguage})`,
        passed: exec.exitCode === 0 && !exec.timedOut,
        detail: exec.exitCode === 0 ? `Executed cleanly in ${exec.executionMs}ms.` : `Exited with code ${exec.exitCode}.`
      });
      if (exec.exitCode !== 0) {
        missingSuggestions.push(`Fix runtime/compile error reported by sandbox: ${exec.stderr.slice(0, 200)}`);
      }
    } catch (err) {
      checks.push({
        name: `Isolated Sandbox Run (${input.codeLanguage})`,
        passed: false,
        detail: (err as Error).message
      });
    }
  }

  const requiredTokens = input.autoTestConfig?.requiredTokens || [];
  if (requiredTokens.length > 0) {
    const haystack = `${input.codeSnippet || ''}\n${input.attachmentNames.join(' ')}`.toLowerCase();
    const matched = requiredTokens.filter((t) => haystack.includes(t.toLowerCase()));
    const passedTokens = Boolean(input.codeSnippet && input.codeSnippet.trim()) ? matched.length === requiredTokens.length : false;
    checks.push({
      name: 'Course Concept Token Check (Code Snippet)',
      passed: passedTokens,
      detail:
        input.codeSnippet && input.codeSnippet.trim()
          ? `Detected ${matched.length}/${requiredTokens.length} expected concept markers (${requiredTokens.join(', ')}).`
          : 'No inline snippet pasted for automated token check; reviewer will inspect uploaded files/repo directly.'
    });
    if (input.codeSnippet && input.codeSnippet.trim()) {
      for (const t of requiredTokens) {
        if (!matched.includes(t)) {
          missingSuggestions.push(`Inline snippet does not show "${t}" — confirm it exists in your repository/files.`);
        }
      }
    }
  }

  const passedCount = checks.filter((c) => c.passed).length;
  const automatedScoreHint = checks.length > 0 ? Math.round((passedCount / checks.length) * 100) : 0;

  const aiReviewFeedback = [
    `Automated Pre-Review Summary (${passedCount}/${checks.length} automated checks passed; indicative score ${automatedScoreHint}%).`,
    'Important: Automated checks and AI suggestions assist evaluation only — final project approval and certificate issuance require verified Trainer or Administrator review.',
    missingSuggestions.length > 0 ? `Items to verify: ${missingSuggestions.join(' ')}` : 'Submitted artifacts look ready for human rubric review.'
  ].join(' ');

  return {
    checks,
    sandboxResult,
    automatedScoreHint,
    aiReviewFeedback,
    missingSuggestions,
    improvements
  };
}

// Student: View own assigned projects + unlocked/locked course projects across enrollments
projectsRouter.get('/my', requireRoles('STUDENT'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const studentId = req.user!.studentProfileId!;
    const [assignments, enrollments] = await Promise.all([
      prisma.projectAssignment.findMany({
        where: { studentId },
        include: {
          course: { select: { id: true, code: true, title: true, difficulty: true, requireProjectForCertificate: true } },
          project: true,
          submissions: { orderBy: { submittedAt: 'desc' } }
        },
        orderBy: { assignedAt: 'desc' }
      }),
      prisma.studentEnrollment.findMany({
        where: { studentId },
        include: {
          course: {
            select: {
              id: true,
              code: true,
              title: true,
              difficulty: true,
              project: true
            }
          }
        }
      })
    ]);

    const assignedCourseIds = new Set(assignments.map((a) => a.courseId));
    const upcomingCourseProjects = enrollments
      .filter((e) => e.course.project && !assignedCourseIds.has(e.courseId))
      .map((e) => ({
        course: { id: e.course.id, code: e.course.code, title: e.course.title, difficulty: e.course.difficulty },
        project: e.course.project,
        overallProgressPct: e.overallProgressPct
      }));

    res.json({ success: true, data: { assignments, upcomingCourseProjects } });
  } catch (err) {
    next(err);
  }
});

// Get project spec + assignment details for a course
projectsRouter.get('/course/:courseId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const course = await prisma.course.findUnique({
      where: { id: req.params.courseId },
      include: { project: true }
    });
    if (!course) return next(new AppError('Course not found.', 404, 'NOT_FOUND'));

    let assignment = null;
    if (req.user!.role === 'STUDENT' && req.user!.studentProfileId && course.project) {
      assignment = await prisma.projectAssignment.findUnique({
        where: { projectId_studentId: { projectId: course.project.id, studentId: req.user!.studentProfileId } },
        include: { submissions: { orderBy: { submittedAt: 'desc' } } }
      });
    }

    res.json({ success: true, data: { course: { id: course.id, code: course.code, title: course.title, requireProjectForCertificate: course.requireProjectForCertificate }, project: course.project, assignment } });
  } catch (err) {
    next(err);
  }
});

// Student: Submit or Resubmit an Assigned Practical Project
projectsRouter.post(
  '/:assignmentId/submit',
  requireRoles('STUDENT'),
  validateBody(submitProjectSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const studentId = req.user!.studentProfileId!;
      const assignment = await prisma.projectAssignment.findUnique({
        where: { id: req.params.assignmentId },
        include: { project: true, course: true, submissions: { select: { id: true } } }
      });
      if (!assignment || assignment.studentId !== studentId) {
        return next(new AppError('Assigned project not found.', 404, 'NOT_FOUND'));
      }
      if (assignment.status === 'APPROVED') {
        return next(new AppError('This project has already been approved.', 409, 'ALREADY_APPROVED'));
      }

      const attachmentsMeta: Array<{ originalName: string; storedName: string; mimeType: string; sizeBytes: number }> = [];
      const projectsUploadDir = path.join(env.uploadDir, 'projects');
      if (req.body.attachments && req.body.attachments.length > 0) {
        await fs.promises.mkdir(projectsUploadDir, { recursive: true });
        for (const att of req.body.attachments as Array<{ fileName: string; mimeType: string; contentBase64: string }>) {
          const buf = Buffer.from(att.contentBase64, 'base64');
          const check = validateProjectUpload(att.fileName, buf.length);
          if (!check.valid) {
            return next(new AppError(check.error || 'Invalid attachment', 400, 'INVALID_PROJECT_FILE'));
          }
          const storedName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${check.ext}`;
          const dest = path.join(projectsUploadDir, storedName);
          await fs.promises.writeFile(dest, buf);
          attachmentsMeta.push({
            originalName: path.basename(att.fileName),
            storedName,
            mimeType: att.mimeType,
            sizeBytes: buf.length
          });
        }
      }

      const hasAny =
        Boolean(req.body.repoUrl) ||
        Boolean(req.body.liveUrl) ||
        Boolean(req.body.codeSnippet && req.body.codeSnippet.trim()) ||
        attachmentsMeta.length > 0;
      if (!hasAny) {
        return next(new AppError('Provide at least one submission artifact: GitHub repo URL, live URL, code snippet, or uploaded file.', 400, 'EMPTY_SUBMISSION'));
      }

      const autoEval = await runAutomatedProjectCheck({
        autoTestConfig: assignment.project.autoTestConfig as { language?: string; requiredTokens?: string[]; sampleNote?: string } | null,
        codeSnippet: req.body.codeSnippet,
        codeLanguage: req.body.codeLanguage,
        repoUrl: req.body.repoUrl,
        liveUrl: req.body.liveUrl,
        attachmentNames: attachmentsMeta.map((a) => a.originalName)
      });

      const attemptNumber = assignment.submissions.length + 1;

      const submission = await prisma.$transaction(async (tx) => {
        const sub = await tx.projectSubmission.create({
          data: {
            assignmentId: assignment.id,
            studentId,
            repoUrl: req.body.repoUrl || null,
            liveUrl: req.body.liveUrl || null,
            notes: req.body.notes || null,
            codeSnippet: req.body.codeSnippet || null,
            codeLanguage: req.body.codeLanguage || null,
            attachmentsJson: attachmentsMeta as unknown as Prisma.InputJsonValue,
            autoTestResultJson: autoEval as unknown as Prisma.InputJsonValue,
            aiReviewFeedback: autoEval.aiReviewFeedback,
            status: 'SUBMITTED',
            attemptNumber
          }
        });

        await tx.projectAssignment.update({
          where: { id: assignment.id },
          data: { status: 'SUBMITTED' }
        });

        return sub;
      });

      // Notify Admins & assigned Trainers
      const [admins, trainers] = await Promise.all([
        prisma.user.findMany({ where: { role: { code: { in: ['ADMIN', 'SUPER_ADMIN'] } }, isActive: true }, select: { id: true } }),
        prisma.trainerAssignment.findMany({
          where: { courseId: assignment.courseId, status: 'ACTIVE' },
          include: { trainer: { select: { userId: true } } }
        })
      ]);
      const recipientIds = Array.from(new Set([...admins.map((a) => a.id), ...trainers.map((t) => t.trainer.userId)]));
      if (recipientIds.length > 0) {
        await prisma.notification.createMany({
          data: recipientIds.map((userId) => ({
            userId,
            title: 'New Project Submission for Review',
            message: `${req.user!.fullName} submitted "${assignment.project.title}" (Attempt #${attemptNumber}) in ${assignment.course.code}.`,
            type: 'PROJECT_SUBMITTED',
            metadata: { submissionId: submission.id, courseId: assignment.courseId }
          }))
        });
      }

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'PROJECT_SUBMITTED',
        entityType: 'PROJECT_SUBMISSION',
        entityId: submission.id,
        ipAddress: req.ip,
        details: { courseId: assignment.courseId, attemptNumber, filesUploaded: attachmentsMeta.length }
      });

      res.status(201).json({ success: true, data: submission });
    } catch (err) {
      next(err);
    }
  }
);

// Secure Download of Uploaded Project Files
projectsRouter.get('/files/:submissionId/:storedName', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const submission = await prisma.projectSubmission.findUnique({
      where: { id: req.params.submissionId },
      include: { assignment: true }
    });
    if (!submission) return next(new AppError('Submission not found.', 404, 'NOT_FOUND'));

    if (req.user!.role === 'STUDENT' && submission.studentId !== req.user!.studentProfileId) {
      return next(new AppError('Unauthorized file download.', 403, 'FORBIDDEN'));
    }
    if (req.user!.role === 'TRAINER') {
      const assigned = await prisma.trainerAssignment.findFirst({
        where: { courseId: submission.assignment.courseId, trainerId: req.user!.trainerProfileId, status: 'ACTIVE' }
      });
      if (!assigned) return next(new AppError('You are not assigned to review this course.', 403, 'FORBIDDEN'));
    }

    const attachments = (submission.attachmentsJson || []) as Array<{ originalName: string; storedName: string }>;
    const safeName = path.basename(req.params.storedName);
    const match = attachments.find((a) => a.storedName === safeName);
    if (!match) return next(new AppError('Attachment record not found.', 404, 'NOT_FOUND'));

    const filePath = path.join(env.uploadDir, 'projects', safeName);
    if (!fs.existsSync(filePath)) return next(new AppError('File not found on disk.', 404, 'FILE_MISSING'));

    res.download(filePath, match.originalName);
  } catch (err) {
    next(err);
  }
});

// Admin / Super Admin / Assigned Trainer: List project submissions queue
projectsRouter.get(
  '/submissions',
  requireRoles('TRAINER', 'ADMIN', 'SUPER_ADMIN'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const status = typeof req.query.status === 'string' && req.query.status ? req.query.status : undefined;
      const courseId = typeof req.query.courseId === 'string' && req.query.courseId ? req.query.courseId : undefined;

      let allowedCourseFilter: Prisma.ProjectAssignmentWhereInput = {};
      if (req.user!.role === 'TRAINER') {
        const assigns = await prisma.trainerAssignment.findMany({
          where: { trainerId: req.user!.trainerProfileId, status: 'ACTIVE' },
          select: { courseId: true }
        });
        const ids = assigns.map((a) => a.courseId);
        if (courseId && !ids.includes(courseId)) {
          return next(new AppError('Not assigned to this course.', 403, 'NOT_ASSIGNED'));
        }
        allowedCourseFilter = { courseId: courseId ? courseId : { in: ids } };
      } else if (courseId) {
        allowedCourseFilter = { courseId };
      }

      const submissions = await prisma.projectSubmission.findMany({
        where: {
          ...(status ? { status: status as never } : {}),
          assignment: allowedCourseFilter
        },
        include: {
          student: { include: { user: { select: { id: true, fullName: true, email: true } } } },
          reviewedBy: { select: { fullName: true, email: true } },
          assignment: {
            include: {
              course: { select: { id: true, code: true, title: true } },
              project: true
            }
          }
        },
        orderBy: { submittedAt: 'desc' },
        take: 100
      });

      res.json({ success: true, data: submissions });
    } catch (err) {
      next(err);
    }
  }
);

// Trainer / Admin / Super Admin: Review & Approve / Request Revision / Reject a submission
projectsRouter.post(
  '/submissions/:id/review',
  requireRoles('TRAINER', 'ADMIN', 'SUPER_ADMIN'),
  validateBody(reviewProjectSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const submission = await prisma.projectSubmission.findUnique({
        where: { id: req.params.id },
        include: {
          student: { select: { id: true, userId: true } },
          assignment: { include: { course: true, project: true } }
        }
      });
      if (!submission) return next(new AppError('Submission not found.', 404, 'NOT_FOUND'));

      if (req.user!.role === 'TRAINER') {
        const assigned = await prisma.trainerAssignment.findFirst({
          where: { courseId: submission.assignment.courseId, trainerId: req.user!.trainerProfileId, status: 'ACTIVE' }
        });
        if (!assigned) return next(new AppError('Not assigned to review this course.', 403, 'NOT_ASSIGNED'));
      }

      if (req.body.decision === 'APPROVED' && req.body.scorePct < submission.assignment.project.passingScorePct) {
        return next(
          new AppError(
            `Cannot approve with score ${req.body.scorePct}%. Minimum passing score is ${submission.assignment.project.passingScorePct}%.`,
            400,
            'BELOW_PASSING_SCORE'
          )
        );
      }

      const updated = await prisma.$transaction(async (tx) => {
        const sub = await tx.projectSubmission.update({
          where: { id: submission.id },
          data: {
            status: req.body.decision,
            scorePct: req.body.scorePct,
            trainerFeedback: req.body.trainerFeedback,
            missingRequirements: req.body.missingRequirements as Prisma.InputJsonValue,
            identifiedErrors: req.body.identifiedErrors as Prisma.InputJsonValue,
            improvements: req.body.improvements as Prisma.InputJsonValue,
            reviewedById: req.user!.id,
            reviewedAt: new Date()
          }
        });

        await tx.projectAssignment.update({
          where: { id: submission.assignmentId },
          data: { status: req.body.decision }
        });

        return sub;
      });

      const decisionLabel =
        req.body.decision === 'APPROVED'
          ? 'Approved'
          : req.body.decision === 'NEEDS_REVISION'
          ? 'Revision Requested'
          : 'Rejected';

      await prisma.notification.create({
        data: {
          userId: submission.student.userId,
          title: `Project Review: ${decisionLabel}`,
          message: `Your project "${submission.assignment.project.title}" received ${req.body.scorePct}% (${decisionLabel}). Feedback: ${req.body.trainerFeedback.slice(0, 180)}`,
          type: 'PROJECT_REVIEWED',
          metadata: { submissionId: submission.id, status: req.body.decision }
        }
      });

      await recordAuditLog({
        actorId: req.user!.id,
        action: `PROJECT_${req.body.decision}`,
        entityType: 'PROJECT_SUBMISSION',
        entityId: submission.id,
        ipAddress: req.ip,
        details: { scorePct: req.body.scorePct, courseId: submission.assignment.courseId }
      });

      let certificateAutoIssued = false;
      if (req.body.decision === 'APPROVED') {
        certificateAutoIssued = await checkAndAutoIssueCertificate(submission.studentId, submission.assignment.courseId);
      }

      res.json({ success: true, data: { submission: updated, certificateAutoIssued } });
    } catch (err) {
      next(err);
    }
  }
);

// Admin / Assigned Trainer: Create or Edit the Course's Final Project instructions & rubric
projectsRouter.put(
  '/course/:courseId',
  requireRoles('TRAINER', 'ADMIN', 'SUPER_ADMIN'),
  validateBody(upsertCourseProjectSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const course = await prisma.course.findUnique({ where: { id: req.params.courseId } });
      if (!course) return next(new AppError('Course not found.', 404, 'NOT_FOUND'));

      if (req.user!.role === 'TRAINER') {
        const assigned = await prisma.trainerAssignment.findFirst({
          where: { courseId: course.id, trainerId: req.user!.trainerProfileId, status: 'ACTIVE' }
        });
        if (!assigned) return next(new AppError('Not assigned to manage this course project.', 403, 'NOT_ASSIGNED'));
      }

      const project = await prisma.courseProject.upsert({
        where: { courseId: course.id },
        update: {
          title: req.body.title,
          description: req.body.description,
          objectives: req.body.objectives as Prisma.InputJsonValue,
          requiredFeatures: req.body.requiredFeatures as Prisma.InputJsonValue,
          technicalRequirements: req.body.technicalRequirements as Prisma.InputJsonValue,
          stepByStepInstructions: req.body.stepByStepInstructions as Prisma.InputJsonValue,
          expectedResult: req.body.expectedResult,
          evaluationCriteria: req.body.evaluationCriteria as Prisma.InputJsonValue,
          deadlineDays: req.body.deadlineDays ?? null,
          submissionInstructions: req.body.submissionInstructions,
          passingScorePct: req.body.passingScorePct,
          requiresHumanReview: req.body.requiresHumanReview,
          isPublished: req.body.isPublished
        },
        create: {
          courseId: course.id,
          title: req.body.title,
          description: req.body.description,
          objectives: req.body.objectives as Prisma.InputJsonValue,
          requiredFeatures: req.body.requiredFeatures as Prisma.InputJsonValue,
          technicalRequirements: req.body.technicalRequirements as Prisma.InputJsonValue,
          stepByStepInstructions: req.body.stepByStepInstructions as Prisma.InputJsonValue,
          expectedResult: req.body.expectedResult,
          evaluationCriteria: req.body.evaluationCriteria as Prisma.InputJsonValue,
          deadlineDays: req.body.deadlineDays ?? null,
          submissionInstructions: req.body.submissionInstructions,
          passingScorePct: req.body.passingScorePct,
          requiresHumanReview: req.body.requiresHumanReview,
          isPublished: req.body.isPublished
        }
      });

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'COURSE_PROJECT_SAVED',
        entityType: 'COURSE_PROJECT',
        entityId: project.id,
        ipAddress: req.ip,
        details: { courseId: course.id }
      });

      res.json({ success: true, data: project });
    } catch (err) {
      next(err);
    }
  }
);
