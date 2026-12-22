import { Router, Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../lib/errors';
import { generateHybridAiAnswer, RagCitation } from '../../lib/rag';
import {
  buildVerifiedVideoRecommendations,
  explainLessonWithAi,
  GeneratedPracticeQuestion,
  generatePracticeQuestions,
  gradePracticeQuestions
} from '../../lib/aiTutor';
import { ExternalSourceCitation } from '../../lib/webSearch';
import { authenticate } from '../../middleware/auth.middleware';
import { requireRoles } from '../../middleware/rbac.middleware';
import { validateBody } from '../../middleware/validate.middleware';

export const aiRouter = Router();
aiRouter.use(authenticate);

// Verified video/docs recommendations (available to Admin, Trainer, Student)
aiRouter.post('/recommend-videos', requireRoles('TRAINER', 'ADMIN', 'SUPER_ADMIN', 'STUDENT'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const lessonId = typeof req.body.lessonId === 'string' ? req.body.lessonId : '';
    const lesson = lessonId
      ? await prisma.lesson.findUnique({
          where: { id: lessonId },
          include: { module: { include: { course: true } }, videos: { take: 1 } }
        })
      : null;

    const lessonTitle = lesson?.title || String(req.body.lessonTitle || 'Web Development');
    const courseTitle = lesson?.module.course.title || String(req.body.courseTitle || 'SmartLMS Course');
    const languageTag = lesson?.module.course.languageTag || String(req.body.languageTag || 'JavaScript');
    const existing = lesson?.videos?.[0];

    const recommendations = buildVerifiedVideoRecommendations({
      lessonTitle,
      courseTitle,
      languageTag,
      existingDocsUrl: existing?.docsUrl,
      existingEmbedUrl: existing?.embedUrl
    });

    res.json({ success: true, data: { lessonTitle, courseTitle, languageTag, recommendations } });
  } catch (err) {
    next(err);
  }
});

aiRouter.use(requireRoles('STUDENT', 'ADMIN', 'SUPER_ADMIN'));

const chatSchema = z.object({
  conversationId: z.string().optional(),
  courseId: z.string().optional(),
  lessonId: z.string().optional(),
  studentCode: z.string().max(12000).optional(),
  hintMode: z.boolean().optional(),
  message: z.string().trim().min(1, 'Message cannot be empty').max(3000),
  language: z.enum(['EN', 'OM', 'AM']).optional()
});

function unpackMessageCitations(raw: unknown): {
  citations: RagCitation[];
  externalSources: ExternalSourceCitation[];
} {
  if (Array.isArray(raw)) {
    return { citations: raw as RagCitation[], externalSources: [] };
  }
  if (raw && typeof raw === 'object') {
    const obj = raw as { modules?: RagCitation[]; external?: ExternalSourceCitation[] };
    return {
      citations: Array.isArray(obj.modules) ? obj.modules : [],
      externalSources: Array.isArray(obj.external) ? obj.external : []
    };
  }
  return { citations: [], externalSources: [] };
}

aiRouter.get('/conversations', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const conversations = await prisma.aIConversation.findMany({
      where: { userId: req.user!.id },
      include: {
        course: { select: { id: true, title: true, code: true } },
        messages: { orderBy: { createdAt: 'desc' }, take: 1 }
      },
      orderBy: { updatedAt: 'desc' }
    });
    res.json({ success: true, data: conversations });
  } catch (err) {
    next(err);
  }
});

aiRouter.get('/conversations/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const conv = await prisma.aIConversation.findUnique({
      where: { id: req.params.id },
      include: {
        course: { select: { id: true, title: true, code: true } },
        messages: { orderBy: { createdAt: 'asc' } }
      }
    });
    if (!conv || conv.userId !== req.user!.id) {
      return next(new AppError('AI conversation not found.', 404, 'NOT_FOUND'));
    }

    const formattedMessages = conv.messages.map((m) => {
      const { citations, externalSources } = unpackMessageCitations(m.citations);
      return {
        id: m.id,
        role: m.role,
        content: m.content,
        mode: m.mode,
        createdAt: m.createdAt,
        citations,
        externalSources
      };
    });

    res.json({ success: true, data: { ...conv, messages: formattedMessages } });
  } catch (err) {
    next(err);
  }
});

aiRouter.delete('/conversations/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const conv = await prisma.aIConversation.findUnique({ where: { id: req.params.id } });
    if (!conv || conv.userId !== req.user!.id) {
      return next(new AppError('AI conversation not found.', 404, 'NOT_FOUND'));
    }
    await prisma.aIConversation.delete({ where: { id: conv.id } });
    res.json({ success: true, data: { deletedId: conv.id } });
  } catch (err) {
    next(err);
  }
});

aiRouter.post('/chat', validateBody(chatSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = req.user!;
    const language = (req.body.language || user.language || 'EN') as 'EN' | 'OM' | 'AM';

    let allowedCourseIds: string[] = [];
    if (user.role === 'STUDENT' && user.studentProfileId) {
      const enrollments = await prisma.studentEnrollment.findMany({
        where: { studentId: user.studentProfileId },
        select: { courseId: true }
      });
      allowedCourseIds = enrollments.map((e) => e.courseId);
    } else {
      const all = await prisma.course.findMany({ select: { id: true } });
      allowedCourseIds = all.map((c) => c.id);
    }

    if (req.body.courseId && user.role === 'STUDENT' && !allowedCourseIds.includes(req.body.courseId)) {
      return next(new AppError('You do not have access to materials for the selected course.', 403, 'FORBIDDEN_COURSE'));
    }

    let conversation = req.body.conversationId
      ? await prisma.aIConversation.findUnique({
          where: { id: req.body.conversationId },
          include: { messages: { orderBy: { createdAt: 'asc' } } }
        })
      : null;

    if (req.body.conversationId && (!conversation || conversation.userId !== user.id)) {
      return next(new AppError('Conversation not found.', 404, 'NOT_FOUND'));
    }

    if (!conversation) {
      conversation = await prisma.aIConversation.create({
        data: {
          userId: user.id,
          courseId: req.body.courseId || null,
          title: req.body.message.slice(0, 60),
          language
        },
        include: { messages: true }
      });
    }

    let lessonContext: { title: string; overview: string; explanationMarkdown: string; challengePrompt?: string | null; courseId: string } | null = null;
    if (req.body.lessonId) {
      const lesson = await prisma.lesson.findUnique({
        where: { id: req.body.lessonId },
        include: { module: true }
      });
      if (lesson) {
        lessonContext = {
          title: lesson.title,
          overview: lesson.overview,
          explanationMarkdown: lesson.explanationMarkdown,
          challengePrompt: lesson.challengePrompt,
          courseId: lesson.module.courseId
        };
      }
    }

    const aiResult = await generateHybridAiAnswer({
      prompt: req.body.message,
      language,
      allowedCourseIds,
      selectedCourseId: req.body.courseId || lessonContext?.courseId || conversation.courseId,
      lessonContext,
      studentCode: req.body.studentCode,
      hintMode: Boolean(req.body.hintMode),
      history: conversation.messages.map((m) => ({ role: m.role, content: m.content }))
    });

    const packedCitations = {
      modules: aiResult.citations,
      external: aiResult.externalSources
    };

    const [userMsg, assistantMsg] = await prisma.$transaction([
      prisma.aIMessage.create({
        data: {
          conversationId: conversation.id,
          role: 'USER',
          content: req.body.message,
          mode: aiResult.mode
        }
      }),
      prisma.aIMessage.create({
        data: {
          conversationId: conversation.id,
          role: 'ASSISTANT',
          content: aiResult.answer,
          citations: packedCitations as unknown as Prisma.InputJsonValue,
          mode: aiResult.mode
        }
      }),
      prisma.aIConversation.update({
        where: { id: conversation.id },
        data: { updatedAt: new Date(), language }
      })
    ]);

    res.json({
      success: true,
      data: {
        conversationId: conversation.id,
        userMessage: userMsg,
        assistantMessage: assistantMsg,
        citations: aiResult.citations,
        externalSources: aiResult.externalSources,
        mode: aiResult.mode
      }
    });
  } catch (err) {
    next(err);
  }
});

const explainLessonSchema = z.object({
  lessonId: z.string().min(1),
  mode: z.enum(['simpler', 'detailed', 'examples', 'step_by_step', 'real_world', 'compare', 'translate']),
  compareWith: z.string().trim().max(120).optional(),
  language: z.enum(['EN', 'OM', 'AM']).optional()
});

aiRouter.post('/explain-lesson', validateBody(explainLessonSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const lesson = await prisma.lesson.findUnique({
      where: { id: req.body.lessonId },
      include: { module: { include: { course: true } } }
    });
    if (!lesson) return next(new AppError('Lesson not found.', 404, 'NOT_FOUND'));

    if (req.user!.role === 'STUDENT' && req.user!.studentProfileId) {
      const enrolled = await prisma.studentEnrollment.findUnique({
        where: { studentId_courseId: { studentId: req.user!.studentProfileId, courseId: lesson.module.courseId } }
      });
      if (!enrolled) return next(new AppError('Enroll in this course to use AI lesson explanations.', 403, 'NOT_ENROLLED'));
    }

    const result = await explainLessonWithAi({
      lesson: {
        id: lesson.id,
        title: lesson.title,
        overview: lesson.overview,
        explanationMarkdown: lesson.explanationMarkdown,
        challengePrompt: lesson.challengePrompt,
        challengeLanguage: lesson.challengeLanguage,
        challengeTestsJson: lesson.challengeTestsJson,
        structuredContent: lesson.structuredContent as never
      },
      courseTitle: lesson.module.course.title,
      languageTag: lesson.module.course.languageTag,
      mode: req.body.mode,
      compareWith: req.body.compareWith,
      language: (req.body.language || req.user!.language || 'EN') as 'EN' | 'OM' | 'AM'
    });

    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

const practiceGenSchema = z.object({
  courseId: z.string().optional(),
  lessonId: z.string().optional(),
  weakTopic: z.string().trim().max(160).optional(),
  difficulty: z.enum(['EASY', 'MEDIUM', 'DIFFICULT', 'ADVANCED']).default('MEDIUM'),
  count: z.coerce.number().int().min(3).max(8).default(5)
});

aiRouter.post('/practice-questions', requireRoles('STUDENT'), validateBody(practiceGenSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const studentId = req.user!.studentProfileId!;
    const lesson = req.body.lessonId
      ? await prisma.lesson.findUnique({
          where: { id: req.body.lessonId },
          include: { module: { include: { course: true } } }
        })
      : null;

    const course = lesson?.module.course
      ? lesson.module.course
      : req.body.courseId
      ? await prisma.course.findUnique({ where: { id: req.body.courseId } })
      : await prisma.studentEnrollment
          .findFirst({ where: { studentId }, include: { course: true } })
          .then((e) => e?.course || null);

    if (!course) {
      return next(new AppError('Please enroll in a course first to generate personalized practice questions.', 400, 'COURSE_REQUIRED'));
    }

    const questions = await generatePracticeQuestions({
      courseTitle: course.title,
      courseCode: course.code,
      languageTag: course.languageTag,
      lesson: lesson
        ? {
            id: lesson.id,
            title: lesson.title,
            overview: lesson.overview,
            explanationMarkdown: lesson.explanationMarkdown,
            challengePrompt: lesson.challengePrompt,
            challengeLanguage: lesson.challengeLanguage,
            challengeTestsJson: lesson.challengeTestsJson,
            structuredContent: lesson.structuredContent as never
          }
        : null,
      difficulty: req.body.difficulty,
      weakTopic: req.body.weakTopic,
      count: req.body.count
    });

    const saved = await prisma.practiceQuestionSet.create({
      data: {
        studentId,
        courseId: course.id,
        lessonId: lesson?.id || null,
        weakTopic: req.body.weakTopic || lesson?.title || course.title,
        difficulty: req.body.difficulty,
        questionsJson: questions as unknown as Prisma.InputJsonValue
      }
    });

    res.status(201).json({ success: true, data: saved });
  } catch (err) {
    next(err);
  }
});

aiRouter.get('/practice-questions/my', requireRoles('STUDENT'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const sets = await prisma.practiceQuestionSet.findMany({
      where: { studentId: req.user!.studentProfileId! },
      include: {
        course: { select: { id: true, code: true, title: true } },
        lesson: { select: { id: true, title: true } }
      },
      orderBy: { createdAt: 'desc' },
      take: 25
    });
    res.json({ success: true, data: sets });
  } catch (err) {
    next(err);
  }
});

aiRouter.post('/practice-questions/:setId/submit', requireRoles('STUDENT'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const set = await prisma.practiceQuestionSet.findUnique({ where: { id: req.params.setId } });
    if (!set || set.studentId !== req.user!.studentProfileId) {
      return next(new AppError('Practice question set not found.', 404, 'NOT_FOUND'));
    }

    const answers = (req.body?.answers || {}) as Record<string, string>;
    const questions = (set.questionsJson || []) as unknown as GeneratedPracticeQuestion[];
    const graded = await gradePracticeQuestions(questions, answers);

    const updated = await prisma.practiceQuestionSet.update({
      where: { id: set.id },
      data: {
        attemptsJson: { answers, feedback: graded.feedback } as unknown as Prisma.InputJsonValue,
        scorePct: graded.scorePct,
        earnedPoints: graded.earnedPoints,
        totalPoints: graded.totalPoints,
        completedAt: new Date()
      }
    });

    res.json({ success: true, data: { set: updated, ...graded } });
  } catch (err) {
    next(err);
  }
});

aiRouter.get('/weak-areas', requireRoles('STUDENT'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const studentId = req.user!.studentProfileId!;
    const [quizAttempts, practiceSets, enrollments] = await Promise.all([
      prisma.quizAttempt.findMany({
        where: { studentId },
        include: {
          quiz: {
            select: {
              id: true,
              title: true,
              lessonId: true,
              courseId: true,
              course: { select: { id: true, code: true, title: true } },
              lesson: { select: { id: true, title: true } }
            }
          }
        },
        orderBy: { submittedAt: 'desc' },
        take: 40
      }),
      prisma.practiceQuestionSet.findMany({
        where: { studentId, scorePct: { not: null } },
        orderBy: { completedAt: 'desc' },
        take: 20
      }),
      prisma.studentEnrollment.findMany({
        where: { studentId },
        include: { course: { select: { id: true, code: true, title: true } } }
      })
    ]);

    const topicBuckets: Record<string, { topic: string; courseId: string; courseCode: string; lessonId: string | null; scores: number[] }> = {};
    for (const a of quizAttempts) {
      const topic = a.quiz.lesson?.title || a.quiz.title;
      const key = `${a.quiz.courseId}:${topic}`;
      if (!topicBuckets[key]) {
        topicBuckets[key] = {
          topic,
          courseId: a.quiz.courseId,
          courseCode: a.quiz.course.code,
          lessonId: a.quiz.lessonId || null,
          scores: []
        };
      }
      topicBuckets[key].scores.push(a.scorePct);
    }

    const analyzed = Object.values(topicBuckets).map((b) => {
      const avgScore = Math.round(b.scores.reduce((s, v) => s + v, 0) / b.scores.length);
      return {
        topic: b.topic,
        courseId: b.courseId,
        courseCode: b.courseCode,
        lessonId: b.lessonId,
        attempts: b.scores.length,
        avgScore,
        recommendedDifficulty: avgScore < 60 ? 'EASY' : avgScore < 80 ? 'MEDIUM' : 'ADVANCED',
        status: avgScore < 75 ? 'NEEDS_PRACTICE' : 'STRONG'
      };
    });

    const weakAreas = analyzed.filter((x) => x.status === 'NEEDS_PRACTICE').sort((a, b) => a.avgScore - b.avgScore);
    const strongAreas = analyzed.filter((x) => x.status === 'STRONG').sort((a, b) => b.avgScore - a.avgScore);

    const nextActivity =
      weakAreas.length > 0
        ? `Generate targeted ${weakAreas[0].recommendedDifficulty} practice questions for "${weakAreas[0].topic}" (${weakAreas[0].courseCode}) — current average ${weakAreas[0].avgScore}%.`
        : enrollments.length > 0
        ? `You are scoring strongly! Challenge yourself with ADVANCED practice questions or move toward your next lesson/final project in ${enrollments[0].course.code}.`
        : 'Enroll in a course and take your first lesson quiz so SmartLMS can personalize your practice plan.';

    res.json({
      success: true,
      data: {
        weakAreas,
        strongAreas,
        practiceHistory: practiceSets.map((p) => ({
          id: p.id,
          topic: p.weakTopic,
          difficulty: p.difficulty,
          scorePct: p.scorePct,
          completedAt: p.completedAt
        })),
        recommendedNextActivity: nextActivity
      }
    });
  } catch (err) {
    next(err);
  }
});
