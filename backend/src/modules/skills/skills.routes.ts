import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../lib/errors';
import { recordAuditLog } from '../../lib/audit';
import { authenticate } from '../../middleware/auth.middleware';
import { requirePermission, requireRoles } from '../../middleware/rbac.middleware';
import { validateBody } from '../../middleware/validate.middleware';

export const skillsRouter = Router();

function slugify(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

const createCategorySchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(300).optional(),
  sortOrder: z.coerce.number().int().min(0).max(100).optional()
});

const createSkillSchema = z.object({
  categoryId: z.string().min(1),
  name: z.string().trim().min(1).max(80)
});

const updateTrainerSkillsSchema = z.object({
  skills: z
    .array(
      z.object({
        skillId: z.string().min(1),
        proficiencyLevel: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'EXPERT']).default('ADVANCED'),
        yearsUsed: z.coerce.number().int().min(0).max(50).default(1)
      })
    )
    .min(1, 'At least one skill is required')
});

// Public endpoint so Trainer Registration page can load all skill categories & skills
skillsRouter.get('/categories', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const categories = await prisma.skillCategory.findMany({
      include: { skills: { orderBy: { name: 'asc' } } },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }]
    });
    res.json({ success: true, data: categories });
  } catch (err) {
    next(err);
  }
});

// Super Admin / Admin: Add skill category
skillsRouter.post(
  '/categories',
  authenticate,
  requireRoles('ADMIN', 'SUPER_ADMIN'),
  requirePermission('MANAGE_SKILLS'),
  validateBody(createCategorySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const slug = slugify(req.body.name);
      const created = await prisma.skillCategory.create({
        data: {
          name: req.body.name,
          slug,
          description: req.body.description || null,
          sortOrder: req.body.sortOrder ?? 10
        }
      });
      await recordAuditLog({
        actorId: req.user!.id,
        action: 'SKILL_CATEGORY_CREATED',
        entityType: 'SKILL_CATEGORY',
        entityId: created.id,
        ipAddress: req.ip,
        details: { name: created.name }
      });
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  }
);

// Super Admin / Admin: Add new technical skill inside a category
skillsRouter.post(
  '/',
  authenticate,
  requireRoles('ADMIN', 'SUPER_ADMIN'),
  requirePermission('MANAGE_SKILLS'),
  validateBody(createSkillSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const category = await prisma.skillCategory.findUnique({ where: { id: req.body.categoryId } });
      if (!category) return next(new AppError('Skill category not found', 404, 'NOT_FOUND'));

      const created = await prisma.skill.create({
        data: {
          categoryId: category.id,
          name: req.body.name,
          slug: slugify(req.body.name)
        }
      });
      await recordAuditLog({
        actorId: req.user!.id,
        action: 'SKILL_CREATED',
        entityType: 'SKILL',
        entityId: created.id,
        ipAddress: req.ip,
        details: { name: created.name, categoryId: category.id }
      });
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  }
);

// Trainer: Update own registered technical skills
skillsRouter.put(
  '/trainer/me',
  authenticate,
  requireRoles('TRAINER'),
  validateBody(updateTrainerSkillsSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const trainerId = req.user!.trainerProfileId;
      if (!trainerId) return next(new AppError('Trainer profile not found', 404, 'NOT_FOUND'));

      const incoming = req.body.skills as Array<{ skillId: string; proficiencyLevel: string; yearsUsed: number }>;
      const validIds = await prisma.skill.findMany({
        where: { id: { in: incoming.map((i) => i.skillId) } },
        select: { id: true }
      });
      const validSet = new Set(validIds.map((v) => v.id));
      const filtered = incoming.filter((i) => validSet.has(i.skillId));
      if (filtered.length === 0) return next(new AppError('No valid skill IDs supplied', 400, 'INVALID_SKILLS'));

      await prisma.$transaction([
        prisma.trainerSkill.deleteMany({ where: { trainerId } }),
        prisma.trainerSkill.createMany({
          data: filtered.map((s) => ({
            trainerId,
            skillId: s.skillId,
            proficiencyLevel: s.proficiencyLevel,
            yearsUsed: s.yearsUsed
          }))
        })
      ]);

      const updated = await prisma.trainerSkill.findMany({
        where: { trainerId },
        include: { skill: { include: { category: true } } }
      });

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

// Admin / Super Admin: Search, filter, and score-match trainers against a course's required skills
skillsRouter.get(
  '/trainers/match',
  authenticate,
  requireRoles('ADMIN', 'SUPER_ADMIN'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const courseId = typeof req.query.courseId === 'string' ? req.query.courseId : undefined;
      const skillId = typeof req.query.skillId === 'string' ? req.query.skillId : undefined;
      const minExperience = Number(req.query.minExperience || 0);
      const onlyAvailable = req.query.available === 'true';
      const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

      let requiredSkillIds: string[] = [];
      if (courseId) {
        const course = await prisma.course.findUnique({
          where: { id: courseId },
          include: { requiredSkills: true }
        });
        if (course) requiredSkillIds = course.requiredSkills.map((rs) => rs.skillId);
      }

      const trainers = await prisma.trainerProfile.findMany({
        where: {
          user: {
            role: { code: 'TRAINER' },
            email: { not: 'desalegntaresa@admin.dev' }
          },
          experienceYears: { gte: minExperience },
          ...(onlyAvailable ? { isAvailable: true } : {}),
          ...(skillId ? { skills: { some: { skillId } } } : {}),
          ...(search
            ? {
                OR: [
                  { specialization: { contains: search, mode: 'insensitive' } },
                  { user: { fullName: { contains: search, mode: 'insensitive' } } },
                  { user: { email: { contains: search, mode: 'insensitive' } } }
                ]
              }
            : {})
        },
        include: {
          user: { select: { id: true, fullName: true, email: true, phone: true, isActive: true } },
          skills: { include: { skill: { include: { category: true } } } },
          assignments: { where: { status: 'ACTIVE' } }
        }
      });

      const ranked = trainers
        .map((trainer) => {
          const trainerSkillIds = new Set(trainer.skills.map((s) => s.skillId));
          const matchedSkills = requiredSkillIds.filter((id) => trainerSkillIds.has(id));
          const matchScorePct =
            requiredSkillIds.length > 0 ? Math.round((matchedSkills.length / requiredSkillIds.length) * 100) : 100;
          const activeWorkload = trainer.assignments.length;
          return {
            id: trainer.id,
            user: trainer.user,
            experienceYears: trainer.experienceYears,
            specialization: trainer.specialization,
            bio: trainer.bio,
            isAvailable: trainer.isAvailable,
            maxWorkload: trainer.maxWorkload,
            activeWorkload,
            hasCapacity: activeWorkload < trainer.maxWorkload,
            skills: trainer.skills,
            matchScorePct,
            matchedSkillCount: matchedSkills.length,
            requiredSkillCount: requiredSkillIds.length
          };
        })
        .sort((a, b) => b.matchScorePct - a.matchScorePct || b.experienceYears - a.experienceYears);

      res.json({ success: true, data: ranked });
    } catch (err) {
      next(err);
    }
  }
);
