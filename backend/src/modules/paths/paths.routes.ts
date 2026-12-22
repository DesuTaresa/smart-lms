import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../lib/errors';
import { awardAchievementIfEligible } from '../certificates/issueHelper';
import { authenticate } from '../../middleware/auth.middleware';
import { requirePermission, requireRoles } from '../../middleware/rbac.middleware';
import { validateBody } from '../../middleware/validate.middleware';

export const pathsRouter = Router();

const createPathSchema = z.object({
  title: z.string().trim().min(3).max(150),
  description: z.string().trim().min(10).max(1000),
  difficulty: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']).default('BEGINNER'),
  courseIds: z.array(z.string()).min(1)
});

function slugify(v: string): string {
  return v.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + Date.now().toString().slice(-4);
}

// Public & Authenticated Learning Paths (with Student progress & recommendations when authenticated)
pathsRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const paths = await prisma.learningPath.findMany({
      where: { isPublished: true },
      include: {
        courses: {
          orderBy: { stepOrder: 'asc' },
          include: {
            course: {
              select: {
                id: true,
                code: true,
                title: true,
                category: true,
                difficulty: true,
                languageTag: true,
                durationHours: true
              }
            }
          }
        }
      },
      orderBy: { createdAt: 'asc' }
    });

    res.json({ success: true, data: paths });
  } catch (err) {
    next(err);
  }
});

// Authenticated Student Personalized Progress across Learning Paths + Achievements
pathsRouter.get('/my/personalized', authenticate, requireRoles('STUDENT'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const studentId = req.user!.studentProfileId!;

    const [paths, enrollments, certificates, achievements] = await Promise.all([
      prisma.learningPath.findMany({
        where: { isPublished: true },
        include: {
          courses: {
            orderBy: { stepOrder: 'asc' },
            include: {
              course: {
                select: { id: true, code: true, title: true, category: true, difficulty: true, languageTag: true, durationHours: true }
              }
            }
          }
        }
      }),
      prisma.studentEnrollment.findMany({ where: { studentId } }),
      prisma.certificate.findMany({ where: { studentId, status: 'ACTIVE' } }),
      prisma.studentAchievement.findMany({
        where: { studentId },
        include: { achievement: true },
        orderBy: { awardedAt: 'desc' }
      })
    ]);

    const enrollByCourse = new Map(enrollments.map((e) => [e.courseId, e]));
    const certCourses = new Set(certificates.map((c) => c.courseId));

    const personalizedPaths = await Promise.all(
      paths.map(async (path) => {
        let completedCount = 0;
        let nextCourse: { id: string; code: string; title: string } | null = null;
        let currentlyStudying: { id: string; code: string; title: string } | null = null;

        const steps = path.courses.map((step, idx) => {
          const enr = enrollByCourse.get(step.courseId);
          const isCompleted = enr?.status === 'COMPLETED' || certCourses.has(step.courseId);
          const inProgress = Boolean(enr && !isCompleted);
          const prevCompleted = idx === 0 || (enrollByCourse.get(path.courses[idx - 1].courseId)?.status === 'COMPLETED' || certCourses.has(path.courses[idx - 1].courseId));
          const prerequisiteMet = !step.isPrerequisite || prevCompleted;

          if (isCompleted) completedCount++;
          if (inProgress && !currentlyStudying) currentlyStudying = step.course;
          if (!isCompleted && !nextCourse) nextCourse = step.course;

          return {
            stepOrder: step.stepOrder,
            isPrerequisite: step.isPrerequisite,
            prerequisiteMet,
            status: isCompleted ? 'COMPLETED' : inProgress ? 'IN_PROGRESS' : 'NOT_STARTED',
            progressPct: isCompleted ? 100 : enr?.overallProgressPct ?? 0,
            course: step.course
          };
        });

        const total = steps.length;
        const pathProgressPct = total > 0 ? Math.round((completedCount / total) * 100) : 0;
        if (total > 0 && completedCount === total) {
          await awardAchievementIfEligible(studentId, 'PATH_FINISHER');
        }

        return {
          id: path.id,
          slug: path.slug,
          title: path.title,
          description: path.description,
          difficulty: path.difficulty,
          pathProgressPct,
          completedCourses: completedCount,
          totalCourses: total,
          currentlyStudying,
          recommendedNext: nextCourse,
          steps
        };
      })
    );

    res.json({ success: true, data: { paths: personalizedPaths, achievements } });
  } catch (err) {
    next(err);
  }
});

// Admin / Super Admin: Create new Learning Path
pathsRouter.post(
  '/',
  authenticate,
  requireRoles('ADMIN', 'SUPER_ADMIN'),
  requirePermission('MANAGE_COURSES'),
  validateBody(createPathSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const created = await prisma.learningPath.create({
        data: {
          slug: slugify(req.body.title),
          title: req.body.title,
          description: req.body.description,
          difficulty: req.body.difficulty,
          courses: {
            create: (req.body.courseIds as string[]).map((courseId, idx) => ({
              courseId,
              stepOrder: idx + 1,
              isPrerequisite: idx > 0
            }))
          }
        },
        include: { courses: { include: { course: true } } }
      });
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  }
);
