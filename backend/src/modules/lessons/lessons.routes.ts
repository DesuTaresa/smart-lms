import { Router, Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../lib/errors';
import { awardAchievementIfEligible, checkAndAutoIssueCertificate, getCertificateReadiness } from '../certificates/issueHelper';
import { authenticate } from '../../middleware/auth.middleware';
import { requireRoles } from '../../middleware/rbac.middleware';
import { validateBody } from '../../middleware/validate.middleware';

export const lessonsRouter = Router();
lessonsRouter.use(authenticate);

const createLessonSchema = z.object({
  title: z.string().trim().min(3).max(160),
  overview: z.string().trim().min(5).max(1000),
  explanationMarkdown: z.string().trim().min(10).max(50000),
  starterCodeJson: z.record(z.string()).optional(),
  challengePrompt: z.string().trim().max(1000).optional(),
  challengeLanguage: z.string().trim().default('javascript'),
  expectedOutputContains: z.string().trim().max(200).optional(),
  estimatedMins: z.coerce.number().int().min(5).max(300).default(20),
  orderIndex: z.coerce.number().int().min(1).max(200).default(1)
});

const videoSchema = z.object({
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().max(800).optional(),
  videoUrl: z.string().trim().url(),
  embedUrl: z.string().trim().url().optional().or(z.literal('')),
  docsUrl: z.string().trim().url().optional().or(z.literal('')),
  source: z.string().trim().max(120).optional(),
  durationLabel: z.string().trim().max(50).optional(),
  verified: z.boolean().default(true),
  isEmbeddable: z.boolean().default(true)
});

function slugify(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + Date.now().toString().slice(-4);
}

// Get Student's Bookmarked Lessons & Resume Point
lessonsRouter.get('/bookmarks/my', requireRoles('STUDENT'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const studentId = req.user!.studentProfileId!;
    const [bookmarks, recentProgress] = await Promise.all([
      prisma.lessonBookmark.findMany({
        where: { studentId },
        include: {
          lesson: {
            include: { module: { include: { course: { select: { id: true, code: true, title: true } } } } }
          }
        },
        orderBy: { createdAt: 'desc' }
      }),
      prisma.lessonProgress.findMany({
        where: { studentId },
        include: {
          lesson: {
            include: { module: { include: { course: { select: { id: true, code: true, title: true } } } } }
          }
        },
        orderBy: { lastAccessedAt: 'desc' },
        take: 10
      })
    ]);

    res.json({ success: true, data: { bookmarks, recentProgress } });
  } catch (err) {
    next(err);
  }
});

// Get full interactive syllabus (Modules -> Lessons -> Videos -> Quizzes -> Final Exam) for a course
lessonsRouter.get('/course/:courseId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const course = await prisma.course.findUnique({
      where: { id: req.params.courseId },
      include: {
        requiredSkills: { include: { skill: true } },
        modules: {
          orderBy: { orderIndex: 'asc' },
          include: {
            lessons: {
              where: req.user!.role === 'STUDENT' ? { isPublished: true } : {},
              orderBy: { orderIndex: 'asc' },
              include: {
                videos: true,
                quizzes: {
                  where: req.user!.role === 'STUDENT' ? { status: 'PUBLISHED' } : {},
                  select: { id: true, title: true, passingScorePct: true, status: true }
                }
              }
            }
          }
        },
        quizzes: {
          where: { isFinalExam: true, ...(req.user!.role === 'STUDENT' ? { status: 'PUBLISHED' } : {}) },
          select: { id: true, title: true, description: true, passingScorePct: true, status: true }
        },
        assignments: {
          where: { status: 'ACTIVE' },
          include: { trainer: { include: { user: { select: { fullName: true, email: true } } } } }
        },
        project: true
      }
    });
    if (!course) return next(new AppError('Course not found.', 404, 'NOT_FOUND'));

    let enrollment = null;
    let progressMap: Record<string, { completed: boolean; lastAccessedAt: Date }> = {};
    let bookmarkSet = new Set<string>();
    let lastLessonId: string | null = null;
    let certificate = null;
    let readiness = null;

    if (req.user!.role === 'STUDENT' && req.user!.studentProfileId) {
      const studentId = req.user!.studentProfileId;
      enrollment = await prisma.studentEnrollment.findUnique({
        where: { studentId_courseId: { studentId, courseId: course.id } },
        include: { certificateRequest: { include: { certificate: true } } }
      });
      certificate = enrollment?.certificateRequest?.certificate || null;

      const [prog, bms, ready] = await Promise.all([
        prisma.lessonProgress.findMany({ where: { studentId, courseId: course.id }, orderBy: { lastAccessedAt: 'desc' } }),
        prisma.lessonBookmark.findMany({ where: { studentId } }),
        getCertificateReadiness(studentId, course.id)
      ]);
      if (prog.length > 0) lastLessonId = prog[0].lessonId;
      for (const p of prog) progressMap[p.lessonId] = { completed: p.completed, lastAccessedAt: p.lastAccessedAt };
      bookmarkSet = new Set(bms.map((b) => b.lessonId));
      readiness = ready;
    }

    res.json({
      success: true,
      data: {
        course,
        enrollment,
        certificate,
        readiness,
        lastAccessedLessonId: lastLessonId,
        progressMap,
        bookmarkedIds: Array.from(bookmarkSet)
      }
    });
  } catch (err) {
    next(err);
  }
});

// Get Single Interactive Lesson with Previous / Next Navigation, Videos, Quiz & Bookmark status
lessonsRouter.get('/:lessonId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const lesson = await prisma.lesson.findUnique({
      where: { id: req.params.lessonId },
      include: {
        module: { include: { course: true } },
        videos: true,
        quizzes: {
          where: req.user!.role === 'STUDENT' ? { status: 'PUBLISHED' } : {},
          select: { id: true, title: true, passingScorePct: true, status: true }
        }
      }
    });
    if (!lesson) return next(new AppError('Lesson not found.', 404, 'NOT_FOUND'));

    const courseId = lesson.module.courseId;
    if (req.user!.role === 'STUDENT' && req.user!.studentProfileId) {
      const enrolled = await prisma.studentEnrollment.findUnique({
        where: { studentId_courseId: { studentId: req.user!.studentProfileId, courseId } }
      });
      if (!enrolled) {
        return next(new AppError('Please enroll in this course to access its lessons.', 403, 'NOT_ENROLLED'));
      }

      // Record access timestamp for "Resume Learning"
      await prisma.lessonProgress.upsert({
        where: { studentId_lessonId: { studentId: req.user!.studentProfileId, lessonId: lesson.id } },
        update: { lastAccessedAt: new Date() },
        create: { studentId: req.user!.studentProfileId, lessonId: lesson.id, courseId, completed: false }
      });
    }

    const orderedLessons = await prisma.lesson.findMany({
      where: { module: { courseId }, isPublished: true },
      orderBy: [{ module: { orderIndex: 'asc' } }, { orderIndex: 'asc' }],
      select: { id: true, title: true }
    });
    const idx = orderedLessons.findIndex((l) => l.id === lesson.id);
    const previousLesson = idx > 0 ? orderedLessons[idx - 1] : null;
    const nextLesson = idx >= 0 && idx < orderedLessons.length - 1 ? orderedLessons[idx + 1] : null;

    let studentProgress = null;
    let isBookmarked = false;
    if (req.user!.role === 'STUDENT' && req.user!.studentProfileId) {
      const [prog, bm] = await Promise.all([
        prisma.lessonProgress.findUnique({
          where: { studentId_lessonId: { studentId: req.user!.studentProfileId, lessonId: lesson.id } }
        }),
        prisma.lessonBookmark.findUnique({
          where: { studentId_lessonId: { studentId: req.user!.studentProfileId, lessonId: lesson.id } }
        })
      ]);
      studentProgress = prog;
      isBookmarked = Boolean(bm);
    }

    res.json({
      success: true,
      data: {
        lesson,
        previousLesson,
        nextLesson,
        studentProgress,
        isBookmarked
      }
    });
  } catch (err) {
    next(err);
  }
});

// Mark Lesson Complete -> updates course overallProgressPct & checks auto-certificate eligibility
lessonsRouter.post('/:lessonId/complete', requireRoles('STUDENT'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const lesson = await prisma.lesson.findUnique({
      where: { id: req.params.lessonId },
      include: { module: true }
    });
    if (!lesson) return next(new AppError('Lesson not found.', 404, 'NOT_FOUND'));

    const studentId = req.user!.studentProfileId!;
    const courseId = lesson.module.courseId;
    const enrollment = await prisma.studentEnrollment.findUnique({
      where: { studentId_courseId: { studentId, courseId } }
    });
    if (!enrollment) return next(new AppError('You are not enrolled in this course.', 403, 'NOT_ENROLLED'));

    await prisma.lessonProgress.upsert({
      where: { studentId_lessonId: { studentId, lessonId: lesson.id } },
      update: { completed: true, completedAt: new Date(), lastAccessedAt: new Date() },
      create: { studentId, lessonId: lesson.id, courseId, completed: true, completedAt: new Date() }
    });

    const [totalLessons, completedLessons] = await Promise.all([
      prisma.lesson.count({ where: { module: { courseId }, isPublished: true } }),
      prisma.lessonProgress.count({ where: { studentId, courseId, completed: true } })
    ]);
    const pct = totalLessons > 0 ? Math.min(100, Math.round((completedLessons / totalLessons) * 100)) : 0;

    await prisma.studentEnrollment.update({
      where: { id: enrollment.id },
      data: { overallProgressPct: pct }
    });

    await awardAchievementIfEligible(studentId, 'FIRST_LESSON');
    const certificateAutoIssued = await checkAndAutoIssueCertificate(studentId, courseId);
    const readiness = await getCertificateReadiness(studentId, courseId);

    res.json({
      success: true,
      data: {
        lessonId: lesson.id,
        overallProgressPct: pct,
        completedLessons,
        totalLessons,
        certificateAutoIssued,
        projectAutoAssigned: readiness.projectAssigned,
        readiness
      }
    });
  } catch (err) {
    next(err);
  }
});

// Toggle Lesson Bookmark
lessonsRouter.post('/:lessonId/bookmark', requireRoles('STUDENT'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const studentId = req.user!.studentProfileId!;
    const existing = await prisma.lessonBookmark.findUnique({
      where: { studentId_lessonId: { studentId, lessonId: req.params.lessonId } }
    });

    if (existing) {
      await prisma.lessonBookmark.delete({ where: { id: existing.id } });
      res.json({ success: true, data: { bookmarked: false } });
      return;
    }

    await prisma.lessonBookmark.create({ data: { studentId, lessonId: req.params.lessonId } });
    res.json({ success: true, data: { bookmarked: true } });
  } catch (err) {
    next(err);
  }
});

// Admin / Assigned Trainer: Create interactive Lesson in a Module
lessonsRouter.post(
  '/module/:moduleId',
  requireRoles('TRAINER', 'ADMIN', 'SUPER_ADMIN'),
  validateBody(createLessonSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const mod = await prisma.learningModule.findUnique({ where: { id: req.params.moduleId } });
      if (!mod) return next(new AppError('Learning module not found.', 404, 'NOT_FOUND'));

      if (req.user!.role === 'TRAINER') {
        const assigned = await prisma.trainerAssignment.findFirst({
          where: { courseId: mod.courseId, trainerId: req.user!.trainerProfileId, status: 'ACTIVE' }
        });
        if (!assigned) return next(new AppError('Not assigned to this course.', 403, 'NOT_ASSIGNED'));
      }

      const lesson = await prisma.lesson.create({
        data: {
          moduleId: mod.id,
          title: req.body.title,
          slug: slugify(req.body.title),
          overview: req.body.overview,
          explanationMarkdown: req.body.explanationMarkdown,
          starterCodeJson: (req.body.starterCodeJson || {}) as Prisma.InputJsonValue,
          challengePrompt: req.body.challengePrompt || null,
          challengeLanguage: req.body.challengeLanguage,
          challengeTestsJson: req.body.expectedOutputContains
            ? ({ expectedOutputContains: req.body.expectedOutputContains } as Prisma.InputJsonValue)
            : undefined,
          estimatedMins: req.body.estimatedMins,
          orderIndex: req.body.orderIndex
        }
      });

      res.status(201).json({ success: true, data: lesson });
    } catch (err) {
      next(err);
    }
  }
);

// Admin / Assigned Trainer: Add Educational Video to Lesson
lessonsRouter.post(
  '/:lessonId/videos',
  requireRoles('TRAINER', 'ADMIN', 'SUPER_ADMIN'),
  validateBody(videoSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const lesson = await prisma.lesson.findUnique({
        where: { id: req.params.lessonId },
        include: { module: true }
      });
      if (!lesson) return next(new AppError('Lesson not found.', 404, 'NOT_FOUND'));

      if (req.user!.role === 'TRAINER') {
        const assigned = await prisma.trainerAssignment.findFirst({
          where: { courseId: lesson.module.courseId, trainerId: req.user!.trainerProfileId, status: 'ACTIVE' }
        });
        if (!assigned) return next(new AppError('Not assigned to this course.', 403, 'NOT_ASSIGNED'));
      }

      const video = await prisma.lessonVideo.create({
        data: {
          courseId: lesson.module.courseId,
          lessonId: lesson.id,
          title: req.body.title,
          description: req.body.description || null,
          videoUrl: req.body.videoUrl,
          embedUrl: req.body.embedUrl || null,
          docsUrl: req.body.docsUrl || null,
          source: req.body.source || 'Verified External Source',
          durationLabel: req.body.durationLabel || null,
          verified: req.body.verified ?? true,
          isEmbeddable: req.body.isEmbeddable
        }
      });

      res.status(201).json({ success: true, data: video });
    } catch (err) {
      next(err);
    }
  }
);

// Admin / Assigned Trainer: Update or Replace an Educational Video
lessonsRouter.put(
  '/videos/:videoId',
  requireRoles('TRAINER', 'ADMIN', 'SUPER_ADMIN'),
  validateBody(videoSchema.partial()),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const existing = await prisma.lessonVideo.findUnique({ where: { id: req.params.videoId } });
      if (!existing) return next(new AppError('Video not found.', 404, 'NOT_FOUND'));

      if (req.user!.role === 'TRAINER') {
        const assigned = await prisma.trainerAssignment.findFirst({
          where: { courseId: existing.courseId, trainerId: req.user!.trainerProfileId, status: 'ACTIVE' }
        });
        if (!assigned) return next(new AppError('Not assigned to this course.', 403, 'NOT_ASSIGNED'));
      }

      const updated = await prisma.lessonVideo.update({
        where: { id: existing.id },
        data: {
          ...(req.body.title !== undefined ? { title: req.body.title } : {}),
          ...(req.body.description !== undefined ? { description: req.body.description } : {}),
          ...(req.body.videoUrl !== undefined ? { videoUrl: req.body.videoUrl } : {}),
          ...(req.body.embedUrl !== undefined ? { embedUrl: req.body.embedUrl || null } : {}),
          ...(req.body.docsUrl !== undefined ? { docsUrl: req.body.docsUrl || null } : {}),
          ...(req.body.source !== undefined ? { source: req.body.source } : {}),
          ...(req.body.durationLabel !== undefined ? { durationLabel: req.body.durationLabel } : {}),
          ...(req.body.verified !== undefined ? { verified: req.body.verified } : {}),
          ...(req.body.isEmbeddable !== undefined ? { isEmbeddable: req.body.isEmbeddable } : {})
        }
      });

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

// Admin / Assigned Trainer: Delete an Educational Video
lessonsRouter.delete(
  '/videos/:videoId',
  requireRoles('TRAINER', 'ADMIN', 'SUPER_ADMIN'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const existing = await prisma.lessonVideo.findUnique({ where: { id: req.params.videoId } });
      if (!existing) return next(new AppError('Video not found.', 404, 'NOT_FOUND'));

      if (req.user!.role === 'TRAINER') {
        const assigned = await prisma.trainerAssignment.findFirst({
          where: { courseId: existing.courseId, trainerId: req.user!.trainerProfileId, status: 'ACTIVE' }
        });
        if (!assigned) return next(new AppError('Not assigned to this course.', 403, 'NOT_ASSIGNED'));
      }

      await prisma.lessonVideo.delete({ where: { id: existing.id } });
      res.json({ success: true, data: { deletedId: existing.id } });
    } catch (err) {
      next(err);
    }
  }
);
