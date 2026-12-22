import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../lib/errors';
import { checkChallengeExpectation, executeInIsolatedSandbox, SupportedSandboxLanguage } from '../../lib/sandbox';
import { awardAchievementIfEligible } from '../certificates/issueHelper';
import { authenticate } from '../../middleware/auth.middleware';
import { requireRoles } from '../../middleware/rbac.middleware';
import { validateBody } from '../../middleware/validate.middleware';

export const playgroundRouter = Router();
playgroundRouter.use(authenticate);

const runCodeSchema = z.object({
  language: z.enum(['python', 'javascript', 'c', 'cpp', 'java', 'php']),
  code: z.string().min(1, 'Code is required').max(32000)
});

const submitChallengeSchema = z.object({
  lessonId: z.string().optional(),
  language: z.enum(['html', 'css', 'javascript', 'python', 'c', 'cpp', 'java', 'php']),
  code: z.string().min(1).max(32000),
  clientOutput: z.string().optional()
});

playgroundRouter.post('/run', validateBody(runCodeSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await executeInIsolatedSandbox(req.body.language as SupportedSandboxLanguage, req.body.code);
    res.json({ success: true, data: result });
  } catch (err) {
    next(new AppError(err instanceof Error ? err.message : 'Sandbox error', 400, 'SANDBOX_ERROR'));
  }
});

playgroundRouter.post(
  '/submit',
  requireRoles('STUDENT'),
  validateBody(submitChallengeSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const studentId = req.user!.studentProfileId!;
      const lang = req.body.language as string;
      const code = req.body.code as string;
      let output = req.body.clientOutput || '';
      let stderr = '';

      if (lang !== 'html' && lang !== 'css') {
        const execRes = await executeInIsolatedSandbox(lang as SupportedSandboxLanguage, code);
        output = execRes.stdout;
        stderr = execRes.stderr;
      }

      let expectedContains: string | undefined;
      if (req.body.lessonId) {
        const lesson = await prisma.lesson.findUnique({
          where: { id: req.body.lessonId },
          include: { module: true }
        });
        if (lesson) {
          const tests = lesson.challengeTestsJson as { expectedOutputContains?: string } | null;
          expectedContains = tests?.expectedOutputContains;

          await prisma.lessonProgress.upsert({
            where: { studentId_lessonId: { studentId, lessonId: lesson.id } },
            update: { savedCodeJson: { language: lang, code }, lastAccessedAt: new Date() },
            create: {
              studentId,
              lessonId: lesson.id,
              courseId: lesson.module.courseId,
              savedCodeJson: { language: lang, code }
            }
          });
        }
      }

      const passed = !stderr && checkChallengeExpectation(output, code, expectedContains);
      const feedback = passed
        ? 'Great work! Your solution passed the automated exercise check.'
        : stderr
        ? `Execution error: ${stderr}`
        : `Output or code did not match the expected challenge requirement ("${expectedContains}").`;

      const submission = await prisma.codeSubmission.create({
        data: {
          studentId,
          lessonId: req.body.lessonId || null,
          language: lang,
          code,
          output: (output || stderr).slice(0, 4000),
          passed,
          feedback
        }
      });

      if (passed) {
        await awardAchievementIfEligible(studentId, 'CODE_BUILDER');
      }

      res.status(201).json({ success: true, data: { submission, passed, output, stderr, feedback } });
    } catch (err) {
      next(new AppError(err instanceof Error ? err.message : 'Submission error', 400, 'SUBMISSION_ERROR'));
    }
  }
);

playgroundRouter.get('/submissions/my', requireRoles('STUDENT'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const list = await prisma.codeSubmission.findMany({
      where: { studentId: req.user!.studentProfileId! },
      include: { lesson: { select: { id: true, title: true } } },
      orderBy: { createdAt: 'desc' },
      take: 30
    });
    res.json({ success: true, data: list });
  } catch (err) {
    next(err);
  }
});
