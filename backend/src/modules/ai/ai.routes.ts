import { Router, Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../lib/errors';
import { generateHybridAiAnswer, RagCitation } from '../../lib/rag';
import { ExternalSourceCitation } from '../../lib/webSearch';
import { authenticate } from '../../middleware/auth.middleware';
import { requireRoles } from '../../middleware/rbac.middleware';
import { validateBody } from '../../middleware/validate.middleware';

export const aiRouter = Router();
aiRouter.use(authenticate);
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
