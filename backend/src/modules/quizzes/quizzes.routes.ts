import { Router, Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../lib/errors';
import { awardAchievementIfEligible, checkAndAutoIssueCertificate, getCertificateReadiness } from '../certificates/issueHelper';
import { authenticate } from '../../middleware/auth.middleware';
import { requireRoles } from '../../middleware/rbac.middleware';
import { validateBody } from '../../middleware/validate.middleware';

export const quizzesRouter = Router();
quizzesRouter.use(authenticate);

const createQuizSchema = z.object({
  courseId: z.string().min(1),
  lessonId: z.string().optional(),
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().max(500).optional(),
  isFinalExam: z.boolean().default(false),
  passingScorePct: z.coerce.number().int().min(10).max(100).default(70),
  questions: z
    .array(
      z.object({
        type: z.enum(['MULTIPLE_CHOICE', 'TRUE_FALSE', 'FILL_BLANK', 'SHORT_ANSWER', 'CODE_CHALLENGE']),
        prompt: z.string().min(3),
        options: z.array(z.string()).optional(),
        correctAnswer: z.string().min(1),
        explanation: z.string().min(2),
        points: z.coerce.number().int().min(1).max(100).default(10)
      })
    )
    .min(1)
});

const submitQuizSchema = z.object({
  answers: z.record(z.string())
});

export function gradeQuizQuestions(
  questions: Array<{ id: string; type: string; correctAnswer: string; explanation: string; points: number }>,
  submittedAnswers: Record<string, string>,
  passingScorePct: number
) {
  let earnedPoints = 0;
  let totalPoints = 0;

  const feedback = questions.map((q) => {
    totalPoints += q.points;
    const rawUserAns = (submittedAnswers[q.id] || '').trim();
    const expected = q.correctAnswer.trim();

    let isCorrect = false;
    if (q.type === 'CODE_CHALLENGE' || q.type === 'SHORT_ANSWER') {
      isCorrect = rawUserAns.toLowerCase().includes(expected.toLowerCase()) && rawUserAns.length > 0;
    } else {
      isCorrect = rawUserAns.toLowerCase() === expected.toLowerCase();
    }

    if (isCorrect) earnedPoints += q.points;

    return {
      questionId: q.id,
      userAnswer: rawUserAns,
      correctAnswer: expected,
      isCorrect,
      pointsEarned: isCorrect ? q.points : 0,
      pointsPossible: q.points,
      explanation: q.explanation
    };
  });

  const scorePct = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 0;
  const passed = scorePct >= passingScorePct;

  return { earnedPoints, totalPoints, scorePct, passed, feedback };
}

// Student: View own quiz history
quizzesRouter.get('/history/my', requireRoles('STUDENT'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const attempts = await prisma.quizAttempt.findMany({
      where: { studentId: req.user!.studentProfileId! },
      include: {
        quiz: {
          include: {
            course: { select: { id: true, code: true, title: true } },
            lesson: { select: { id: true, title: true } }
          }
        }
      },
      orderBy: { submittedAt: 'desc' },
      take: 50
    });
    res.json({ success: true, data: attempts });
  } catch (err) {
    next(err);
  }
});

// Admin / Trainer: Student quiz performance report & draft review list
quizzesRouter.get(
  '/management/all',
  requireRoles('TRAINER', 'ADMIN', 'SUPER_ADMIN'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      let where: Record<string, unknown> = {};
      if (req.user!.role === 'TRAINER') {
        const assigns = await prisma.trainerAssignment.findMany({
          where: { trainerId: req.user!.trainerProfileId, status: 'ACTIVE' },
          select: { courseId: true }
        });
        where = { courseId: { in: assigns.map((a) => a.courseId) } };
      }

      const [quizzes, attempts] = await Promise.all([
        prisma.quiz.findMany({
          where,
          include: {
            course: { select: { code: true, title: true } },
            lesson: { select: { title: true } },
            _count: { select: { questions: true, attempts: true } }
          },
          orderBy: { createdAt: 'desc' }
        }),
        prisma.quizAttempt.findMany({
          where: where.courseId ? { quiz: { courseId: where.courseId as never } } : {},
          include: {
            student: { include: { user: { select: { fullName: true, email: true } } } },
            quiz: { select: { title: true, isFinalExam: true, course: { select: { code: true } } } }
          },
          orderBy: { submittedAt: 'desc' },
          take: 50
        })
      ]);

      res.json({ success: true, data: { quizzes, recentAttempts: attempts } });
    } catch (err) {
      next(err);
    }
  }
);

// Fetch quiz questions (students do NOT receive correctAnswer prior to submission!)
quizzesRouter.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const quiz = await prisma.quiz.findUnique({
      where: { id: req.params.id },
      include: {
        course: { select: { id: true, code: true, title: true } },
        lesson: { select: { id: true, title: true } },
        questions: {
          orderBy: { orderIndex: 'asc' },
          select: {
            id: true,
            orderIndex: true,
            type: true,
            prompt: true,
            options: true,
            starterCode: true,
            points: true,
            ...(req.user!.role !== 'STUDENT' ? { correctAnswer: true, explanation: true } : {})
          }
        }
      }
    });
    if (!quiz) return next(new AppError('Quiz not found.', 404, 'NOT_FOUND'));
    if (req.user!.role === 'STUDENT' && quiz.status !== 'PUBLISHED') {
      return next(new AppError('This quiz is awaiting trainer/admin review.', 403, 'QUIZ_DRAFT'));
    }

    let previousAttempts: unknown[] = [];
    if (req.user!.role === 'STUDENT' && req.user!.studentProfileId) {
      previousAttempts = await prisma.quizAttempt.findMany({
        where: { quizId: quiz.id, studentId: req.user!.studentProfileId },
        orderBy: { submittedAt: 'desc' },
        take: 10
      });
    }

    res.json({ success: true, data: { quiz, previousAttempts } });
  } catch (err) {
    next(err);
  }
});

// Student: Submit Quiz / Final Exam -> automatic grading + automatic Certificate Issuance check!
quizzesRouter.post(
  '/:id/submit',
  requireRoles('STUDENT'),
  validateBody(submitQuizSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const quiz = await prisma.quiz.findUnique({
        where: { id: req.params.id },
        include: { questions: { orderBy: { orderIndex: 'asc' } } }
      });
      if (!quiz || quiz.status !== 'PUBLISHED') {
        return next(new AppError('Published quiz not found.', 404, 'NOT_FOUND'));
      }

      const studentId = req.user!.studentProfileId!;
      const graded = gradeQuizQuestions(quiz.questions, req.body.answers, quiz.passingScorePct);

      const attempt = await prisma.quizAttempt.create({
        data: {
          quizId: quiz.id,
          studentId,
          scorePct: graded.scorePct,
          earnedPoints: graded.earnedPoints,
          totalPoints: graded.totalPoints,
          passed: graded.passed,
          answersJson: req.body.answers as Prisma.InputJsonValue
        }
      });

      if (graded.passed && graded.scorePct >= 80) {
        await awardAchievementIfEligible(studentId, 'QUIZ_MASTER');
      }

      let certificateAutoIssued = false;
      if (graded.passed) {
        certificateAutoIssued = await checkAndAutoIssueCertificate(studentId, quiz.courseId);
      }
      const readiness = await getCertificateReadiness(studentId, quiz.courseId);

      res.status(201).json({
        success: true,
        data: {
          attempt,
          ...graded,
          certificateAutoIssued,
          projectAutoAssigned: readiness.projectAssigned,
          readiness
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

// Admin / Assigned Trainer: Create manual Quiz
quizzesRouter.post(
  '/',
  requireRoles('TRAINER', 'ADMIN', 'SUPER_ADMIN'),
  validateBody(createQuizSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (req.user!.role === 'TRAINER') {
        const assigned = await prisma.trainerAssignment.findFirst({
          where: { courseId: req.body.courseId, trainerId: req.user!.trainerProfileId, status: 'ACTIVE' }
        });
        if (!assigned) return next(new AppError('Not assigned to this course.', 403, 'NOT_ASSIGNED'));
      }

      const created = await prisma.quiz.create({
        data: {
          courseId: req.body.courseId,
          lessonId: req.body.lessonId || null,
          title: req.body.title,
          description: req.body.description || null,
          isFinalExam: req.body.isFinalExam,
          passingScorePct: req.body.passingScorePct,
          status: 'PUBLISHED',
          reviewedById: req.user!.id,
          questions: {
            create: req.body.questions.map((q: Record<string, unknown>, idx: number) => ({
              orderIndex: idx + 1,
              type: q.type as never,
              prompt: q.prompt as string,
              options: (q.options || undefined) as Prisma.InputJsonValue | undefined,
              correctAnswer: q.correctAnswer as string,
              explanation: q.explanation as string,
              points: Number(q.points || 10)
            }))
          }
        },
        include: { questions: true }
      });

      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  }
);

// AI-Assisted Question Draft Generator from Lesson Content (Requires Admin/Trainer review -> DRAFT status!)
quizzesRouter.post(
  '/generate-draft',
  requireRoles('TRAINER', 'ADMIN', 'SUPER_ADMIN'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const lessonId = String(req.body.lessonId || '');
      const lesson = await prisma.lesson.findUnique({
        where: { id: lessonId },
        include: { module: { include: { course: true } } }
      });
      if (!lesson) return next(new AppError('Lesson not found.', 404, 'NOT_FOUND'));

      if (req.user!.role === 'TRAINER') {
        const assigned = await prisma.trainerAssignment.findFirst({
          where: { courseId: lesson.module.courseId, trainerId: req.user!.trainerProfileId, status: 'ACTIVE' }
        });
        if (!assigned) return next(new AppError('Not assigned to this course.', 403, 'NOT_ASSIGNED'));
      }

      const course = lesson.module.course;
      const draftQuiz = await prisma.quiz.create({
        data: {
          courseId: course.id,
          lessonId: lesson.id,
          title: `AI Draft Quiz: ${lesson.title}`,
          description: `Generated from "${lesson.title}" — review questions before publishing to students.`,
          isFinalExam: false,
          passingScorePct: 70,
          status: 'DRAFT',
          aiGenerated: true,
          questions: {
            create: [
              {
                orderIndex: 1,
                type: 'MULTIPLE_CHOICE',
                prompt: `Based on "${lesson.title}", which statement best describes the core concept?`,
                options: [lesson.overview, 'Unrelated hardware protocol', 'Obsolete syntax removed from standards'],
                correctAnswer: lesson.overview,
                explanation: `Lesson overview highlights: ${lesson.overview}`,
                points: 40
              },
              {
                orderIndex: 2,
                type: 'TRUE_FALSE',
                prompt: `True or False: "${lesson.title}" belongs to the ${course.difficulty} track of ${course.title}.`,
                options: ['True', 'False'],
                correctAnswer: 'True',
                explanation: `${course.title} is organized at the ${course.difficulty} level.`,
                points: 30
              },
              {
                orderIndex: 3,
                type: 'FILL_BLANK',
                prompt: `The programming language/topic used in this lesson is ______.`,
                correctAnswer: course.languageTag,
                explanation: `This course emphasizes ${course.languageTag}.`,
                points: 30
              }
            ]
          }
        },
        include: { questions: true }
      });

      res.status(201).json({ success: true, data: draftQuiz });
    } catch (err) {
      next(err);
    }
  }
);

// Publish a reviewed DRAFT Quiz
quizzesRouter.post(
  '/:id/publish',
  requireRoles('TRAINER', 'ADMIN', 'SUPER_ADMIN'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const quiz = await prisma.quiz.findUnique({ where: { id: req.params.id } });
      if (!quiz) return next(new AppError('Quiz not found.', 404, 'NOT_FOUND'));

      if (req.user!.role === 'TRAINER') {
        const assigned = await prisma.trainerAssignment.findFirst({
          where: { courseId: quiz.courseId, trainerId: req.user!.trainerProfileId, status: 'ACTIVE' }
        });
        if (!assigned) return next(new AppError('Not assigned to this course.', 403, 'NOT_ASSIGNED'));
      }

      const updated = await prisma.quiz.update({
        where: { id: quiz.id },
        data: { status: 'PUBLISHED', reviewedById: req.user!.id }
      });

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);
