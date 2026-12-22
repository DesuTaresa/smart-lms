import { Router, Request, Response, NextFunction } from 'express';
import { prisma } from '../../lib/prisma';

export const searchRouter = Router();

// Public & Authenticated Discovery Search across Courses, Lessons, Paths, Videos & Resources
searchRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const category = typeof req.query.category === 'string' && req.query.category ? req.query.category : undefined;
    const difficulty = typeof req.query.difficulty === 'string' && req.query.difficulty ? req.query.difficulty : undefined;
    const language = typeof req.query.language === 'string' && req.query.language ? req.query.language : undefined;

    const [courses, lessons, paths, videos, files] = await Promise.all([
      prisma.course.findMany({
        where: {
          isPublished: true,
          ...(category ? { category: { equals: category, mode: 'insensitive' } } : {}),
          ...(difficulty ? { difficulty: difficulty as never } : {}),
          ...(language ? { languageTag: { equals: language, mode: 'insensitive' } } : {}),
          ...(q
            ? {
                OR: [
                  { title: { contains: q, mode: 'insensitive' } },
                  { code: { contains: q, mode: 'insensitive' } },
                  { description: { contains: q, mode: 'insensitive' } },
                  { languageTag: { contains: q, mode: 'insensitive' } },
                  { category: { contains: q, mode: 'insensitive' } }
                ]
              }
            : {})
        },
        include: {
          _count: { select: { modules: true, videos: true } }
        },
        orderBy: { code: 'asc' }
      }),
      q
        ? prisma.lesson.findMany({
            where: {
              isPublished: true,
              OR: [
                { title: { contains: q, mode: 'insensitive' } },
                { overview: { contains: q, mode: 'insensitive' } }
              ]
            },
            include: { module: { include: { course: { select: { id: true, code: true, title: true } } } } },
            take: 15
          })
        : Promise.resolve([]),
      prisma.learningPath.findMany({
        where: {
          isPublished: true,
          ...(difficulty ? { difficulty: difficulty as never } : {}),
          ...(q
            ? {
                OR: [
                  { title: { contains: q, mode: 'insensitive' } },
                  { description: { contains: q, mode: 'insensitive' } }
                ]
              }
            : {})
        },
        include: { _count: { select: { courses: true } } }
      }),
      q
        ? prisma.lessonVideo.findMany({
            where: {
              OR: [
                { title: { contains: q, mode: 'insensitive' } },
                { description: { contains: q, mode: 'insensitive' } }
              ]
            },
            include: { course: { select: { id: true, code: true, title: true } } },
            take: 12
          })
        : Promise.resolve([]),
      q
        ? prisma.moduleFile.findMany({
            where: { originalName: { contains: q, mode: 'insensitive' } },
            include: { module: { include: { course: { select: { id: true, code: true, title: true } } } } },
            take: 10
          })
        : Promise.resolve([])
    ]);

    res.json({
      success: true,
      data: { courses, lessons, paths, videos, files }
    });
  } catch (err) {
    next(err);
  }
});
