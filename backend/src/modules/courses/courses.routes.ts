import { Router, Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { z } from 'zod';
import { env } from '../../config/env';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../lib/errors';
import { recordAuditLog } from '../../lib/audit';
import { chunkModuleText, extractKeywords, extractTextFromUploadedFile, indexModuleChunkEmbeddings } from '../../lib/rag';
import { authenticate } from '../../middleware/auth.middleware';
import { requirePermission, requireRoles } from '../../middleware/rbac.middleware';
import { validateBody } from '../../middleware/validate.middleware';

export const coursesRouter = Router();
coursesRouter.use(authenticate);

const createCourseSchema = z.object({
  code: z.string().trim().min(2).max(30),
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(10).max(2000),
  overview: z.string().trim().max(3000).optional(),
  category: z.string().trim().max(80).default('Web Development'),
  difficulty: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']).default('BEGINNER'),
  languageTag: z.string().trim().max(60).default('General'),
  objectives: z.array(z.string()).optional(),
  durationHours: z.coerce.number().int().min(1).max(1000).default(40),
  passingScorePct: z.coerce.number().int().min(1).max(100).default(70),
  minQuizScorePct: z.coerce.number().int().min(1).max(100).default(70),
  minModulesRequired: z.coerce.number().int().min(1).max(100).default(1),
  certificateAutoIssue: z.boolean().default(true),
  requireProjectForCertificate: z.boolean().default(true),
  requireFinalExamForCertificate: z.boolean().default(true),
  isPublished: z.boolean().default(true),
  requiredSkillIds: z.array(z.string()).default([])
});

const assignTrainerSchema = z.object({
  trainerId: z.string().min(1),
  studentId: z.string().optional(),
  notes: z.string().trim().max(500).optional()
});

const createModuleSchema = z.object({
  title: z.string().trim().min(3).max(180),
  summary: z.string().trim().min(5).max(1000),
  contentMarkdown: z.string().trim().min(10).max(50000),
  orderIndex: z.coerce.number().int().min(1).max(200).default(1),
  estimatedMins: z.coerce.number().int().min(5).max(600).default(45),
  isPublished: z.boolean().default(true)
});

const uploadFileSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  mimeType: z.string().trim().min(3).max(120),
  contentBase64: z.string().min(1)
});

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.txt', '.md', '.csv', '.json', '.html', '.doc', '.docx']);

coursesRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const role = req.user!.role;
    const courses = await prisma.course.findMany({
      where:
        role === 'STUDENT'
          ? { isPublished: true }
          : role === 'TRAINER'
            ? {
              assignments: {
                some: { trainerId: req.user!.trainerProfileId, status: 'ACTIVE' }
              }
            }
            : {},
      include: {
        requiredSkills: { include: { skill: true } },
        modules: {
          where: role === 'STUDENT' ? { isPublished: true } : {},
          orderBy: { orderIndex: 'asc' },
          select: { id: true, title: true, summary: true, orderIndex: true, estimatedMins: true, isPublished: true }
        },
        assignments: {
          where: { status: 'ACTIVE' },
          include: {
            trainer: {
              include: {
                user: { select: { id: true, fullName: true, email: true, phone: true } },
                skills: { include: { skill: true } }
              }
            }
          }
        },
        ...(role === 'STUDENT' && req.user!.studentProfileId
          ? {
            enrollments: {
              where: { studentId: req.user!.studentProfileId },
              include: {
                moduleProgress: true,
                certificateRequest: true
              }
            }
          }
          : {
            _count: { select: { enrollments: true, modules: true } }
          })
      },
      orderBy: { createdAt: 'asc' }
    });

    res.json({ success: true, data: courses });
  } catch (err) {
    next(err);
  }
});

coursesRouter.post(
  '/',
  requireRoles('ADMIN', 'SUPER_ADMIN'),
  requirePermission('MANAGE_COURSES'),
  validateBody(createCourseSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const created = await prisma.$transaction(async (tx) => {
        const course = await tx.course.create({
          data: {
            code: req.body.code.toUpperCase(),
            title: req.body.title,
            description: req.body.description,
            overview: req.body.overview || req.body.description,
            category: req.body.category,
            difficulty: req.body.difficulty,
            languageTag: req.body.languageTag,
            objectives: req.body.objectives || undefined,
            durationHours: req.body.durationHours,
            passingScorePct: req.body.passingScorePct,
            minModulesRequired: req.body.minModulesRequired,
            certificateAutoIssue: req.body.certificateAutoIssue ?? true,
            isPublished: req.body.isPublished
          }
        });

        const uniqueSkills = Array.from(new Set(req.body.requiredSkillIds as string[]));
        if (uniqueSkills.length > 0) {
          await tx.courseRequiredSkill.createMany({
            data: uniqueSkills.map((skillId) => ({ courseId: course.id, skillId }))
          });
        }
        return course;
      });

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'COURSE_CREATED',
        entityType: 'COURSE',
        entityId: created.id,
        ipAddress: req.ip,
        details: { code: created.code, title: created.title }
      });

      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  }
);

coursesRouter.put(
  '/:id',
  requireRoles('ADMIN', 'SUPER_ADMIN'),
  requirePermission('MANAGE_COURSES'),
  validateBody(createCourseSchema.partial()),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const existing = await prisma.course.findUnique({ where: { id: req.params.id } });
      if (!existing) return next(new AppError('Course not found', 404, 'NOT_FOUND'));

      const updated = await prisma.$transaction(async (tx) => {
        const course = await tx.course.update({
          where: { id: existing.id },
          data: {
            ...(req.body.title ? { title: req.body.title } : {}),
            ...(req.body.description ? { description: req.body.description } : {}),
            ...(req.body.durationHours !== undefined ? { durationHours: req.body.durationHours } : {}),
            ...(req.body.passingScorePct !== undefined ? { passingScorePct: req.body.passingScorePct } : {}),
            ...(req.body.minQuizScorePct !== undefined ? { minQuizScorePct: req.body.minQuizScorePct } : {}),
            ...(req.body.minModulesRequired !== undefined ? { minModulesRequired: req.body.minModulesRequired } : {}),
            ...(req.body.certificateAutoIssue !== undefined ? { certificateAutoIssue: req.body.certificateAutoIssue } : {}),
            ...(req.body.requireProjectForCertificate !== undefined ? { requireProjectForCertificate: req.body.requireProjectForCertificate } : {}),
            ...(req.body.requireFinalExamForCertificate !== undefined ? { requireFinalExamForCertificate: req.body.requireFinalExamForCertificate } : {}),
            ...(req.body.isPublished !== undefined ? { isPublished: req.body.isPublished } : {}),
            ...(req.body.overview !== undefined ? { overview: req.body.overview } : {}),
            ...(req.body.category !== undefined ? { category: req.body.category } : {}),
            ...(req.body.difficulty !== undefined ? { difficulty: req.body.difficulty } : {}),
            ...(req.body.languageTag !== undefined ? { languageTag: req.body.languageTag } : {})
          }
        });

        if (Array.isArray(req.body.requiredSkillIds)) {
          await tx.courseRequiredSkill.deleteMany({ where: { courseId: course.id } });
          const uniqueSkills = Array.from(new Set(req.body.requiredSkillIds as string[]));
          if (uniqueSkills.length > 0) {
            await tx.courseRequiredSkill.createMany({
              data: uniqueSkills.map((skillId) => ({ courseId: course.id, skillId }))
            });
          }
        }
        return course;
      });

      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

coursesRouter.post('/:id/enroll', requireRoles('STUDENT'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const course = await prisma.course.findUnique({ where: { id: req.params.id } });
    if (!course || !course.isPublished) return next(new AppError('Published course not found', 404, 'NOT_FOUND'));

    const enrollment = await prisma.studentEnrollment.upsert({
      where: {
        studentId_courseId: {
          studentId: req.user!.studentProfileId!,
          courseId: course.id
        }
      },
      update: {},
      create: {
        studentId: req.user!.studentProfileId!,
        courseId: course.id,
        status: 'ACTIVE'
      }
    });

    res.status(201).json({ success: true, data: enrollment });
  } catch (err) {
    next(err);
  }
});

// Admin / Super Admin: Assign trainer based on skills & notify trainer
coursesRouter.post(
  '/:id/assign-trainer',
  requireRoles('ADMIN', 'SUPER_ADMIN'),
  requirePermission('ASSIGN_TRAINERS'),
  validateBody(assignTrainerSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const course = await prisma.course.findUnique({
        where: { id: req.params.id },
        include: { requiredSkills: true }
      });
      if (!course) return next(new AppError('Course not found', 404, 'NOT_FOUND'));

      const trainer = await prisma.trainerProfile.findUnique({
        where: { id: req.body.trainerId },
        include: { user: true, skills: true }
      });
      if (!trainer) return next(new AppError('Trainer not found', 404, 'NOT_FOUND'));

      const requiredIds = course.requiredSkills.map((rs) => rs.skillId);
      const trainerSkillSet = new Set(trainer.skills.map((ts) => ts.skillId));
      const matched = requiredIds.filter((id) => trainerSkillSet.has(id)).length;
      const matchScorePct = requiredIds.length > 0 ? Math.round((matched / requiredIds.length) * 100) : 100;

      const assignment = await prisma.trainerAssignment.create({
        data: {
          courseId: course.id,
          trainerId: trainer.id,
          studentId: req.body.studentId || null,
          assignedById: req.user!.id,
          matchScorePct,
          status: 'ACTIVE',
          notes: req.body.notes || `Skill match: ${matchScorePct}%`
        },
        include: {
          trainer: { include: { user: { select: { id: true, fullName: true, email: true } } } },
          course: { select: { id: true, title: true, code: true } }
        }
      });

      await prisma.notification.create({
        data: {
          userId: trainer.userId,
          title: 'New Course Assignment',
          message: `You have been assigned to "${course.title}" (${course.code}) with a ${matchScorePct}% skill match.`,
          type: 'ASSIGNMENT',
          metadata: { courseId: course.id, assignmentId: assignment.id }
        }
      });

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'TRAINER_ASSIGNED',
        entityType: 'TRAINER_ASSIGNMENT',
        entityId: assignment.id,
        ipAddress: req.ip,
        details: { courseId: course.id, trainerId: trainer.id, matchScorePct }
      });

      res.status(201).json({ success: true, data: assignment });
    } catch (err) {
      next(err);
    }
  }
);

// List modules for a course
coursesRouter.get('/:id/modules', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const courseId = req.params.id;
    const role = req.user!.role;

    if (role === 'STUDENT') {
      const enrollment = await prisma.studentEnrollment.findUnique({
        where: {
          studentId_courseId: { studentId: req.user!.studentProfileId!, courseId }
        }
      });
      if (!enrollment) {
        return next(new AppError('Please enroll in this course first to view modules.', 403, 'NOT_ENROLLED'));
      }
    } else if (role === 'TRAINER') {
      const assigned = await prisma.trainerAssignment.findFirst({
        where: { courseId, trainerId: req.user!.trainerProfileId, status: 'ACTIVE' }
      });
      if (!assigned) {
        return next(new AppError('You are not assigned to this course.', 403, 'NOT_ASSIGNED'));
      }
    }

    const modules = await prisma.learningModule.findMany({
      where: {
        courseId,
        ...(role === 'STUDENT' ? { isPublished: true } : {})
      },
      include: {
        files: {
          select: { id: true, originalName: true, mimeType: true, sizeBytes: true, createdAt: true }
        },
        uploadedBy: { select: { fullName: true, email: true } },
        ...(role === 'STUDENT' && req.user!.studentProfileId
          ? { progressRecords: { where: { studentId: req.user!.studentProfileId } } }
          : {})
      },
      orderBy: { orderIndex: 'asc' }
    });

    res.json({ success: true, data: modules });
  } catch (err) {
    next(err);
  }
});

// Create Learning Module & automatically index RAG chunks
coursesRouter.post(
  '/:id/modules',
  requireRoles('TRAINER', 'ADMIN', 'SUPER_ADMIN'),
  validateBody(createModuleSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const course = await prisma.course.findUnique({ where: { id: req.params.id } });
      if (!course) return next(new AppError('Course not found', 404, 'NOT_FOUND'));

      if (req.user!.role === 'ADMIN' && !req.user!.permissions.includes('UPLOAD_MODULES')) {
        return next(new AppError('Missing UPLOAD_MODULES permission.', 403, 'FORBIDDEN_PERMISSION'));
      }
      if (req.user!.role === 'TRAINER') {
        const assigned = await prisma.trainerAssignment.findFirst({
          where: { courseId: course.id, trainerId: req.user!.trainerProfileId, status: 'ACTIVE' }
        });
        if (!assigned) {
          return next(new AppError('You are not assigned as a trainer for this course.', 403, 'NOT_ASSIGNED'));
        }
      }

      const chunks = chunkModuleText(req.body.title, `${req.body.summary}\n\n${req.body.contentMarkdown}`);

      const created = await prisma.$transaction(async (tx) => {
        const mod = await tx.learningModule.create({
          data: {
            courseId: course.id,
            title: req.body.title,
            summary: req.body.summary,
            contentMarkdown: req.body.contentMarkdown,
            orderIndex: req.body.orderIndex,
            estimatedMins: req.body.estimatedMins,
            isPublished: req.body.isPublished,
            uploadedById: req.user!.id
          }
        });

        if (chunks.length > 0) {
          await tx.moduleChunk.createMany({
            data: chunks.map((content, idx) => ({
              moduleId: mod.id,
              chunkIndex: idx,
              content,
              keywords: extractKeywords(content),
              tokenEstimate: Math.ceil(content.length / 4)
            }))
          });
        }
        return mod;
      });

      const insertedChunks = await prisma.moduleChunk.findMany({
        where: { moduleId: created.id },
        select: { id: true, moduleId: true, content: true }
      });
      await indexModuleChunkEmbeddings(insertedChunks);

      if (created.isPublished) {
        const enrolled = await prisma.studentEnrollment.findMany({
          where: { courseId: course.id },
          include: { student: { select: { userId: true } } }
        });
        if (enrolled.length > 0) {
          await prisma.notification.createMany({
            data: enrolled.map((e) => ({
              userId: e.student.userId,
              title: 'New Learning Material Published',
              message: `New module "${created.title}" has been added to ${course.title} (${course.code}).`,
              type: 'NEW_MATERIAL',
              metadata: { courseId: course.id, moduleId: created.id }
            }))
          });
        }
      }

      await recordAuditLog({
        actorId: req.user!.id,
        action: 'MODULE_CREATED',
        entityType: 'LEARNING_MODULE',
        entityId: created.id,
        ipAddress: req.ip,
        details: { courseId: course.id, chunksIndexed: chunks.length }
      });

      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  }
);

// Upload file attachment to module + extract text & index RAG chunks
coursesRouter.post(
  '/modules/:moduleId/files',
  requireRoles('TRAINER', 'ADMIN', 'SUPER_ADMIN'),
  validateBody(uploadFileSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const mod = await prisma.learningModule.findUnique({ where: { id: req.params.moduleId } });
      if (!mod) return next(new AppError('Learning module not found', 404, 'NOT_FOUND'));

      if (req.user!.role === 'ADMIN' && !req.user!.permissions.includes('UPLOAD_MODULES')) {
        return next(new AppError('Missing UPLOAD_MODULES permission.', 403, 'FORBIDDEN_PERMISSION'));
      }
      if (req.user!.role === 'TRAINER') {
        const assigned = await prisma.trainerAssignment.findFirst({
          where: { courseId: mod.courseId, trainerId: req.user!.trainerProfileId, status: 'ACTIVE' }
        });
        if (!assigned) {
          return next(new AppError('You are not assigned to this course.', 403, 'NOT_ASSIGNED'));
        }
      }

      const ext = path.extname(req.body.fileName).toLowerCase();
      if (!ALLOWED_EXTENSIONS.has(ext)) {
        return next(new AppError('Unsupported file type. Allowed: .pdf, .txt, .md, .csv, .json, .html, .doc, .docx', 400, 'INVALID_FILE_TYPE'));
      }

      const buffer = Buffer.from(req.body.contentBase64, 'base64');
      if (buffer.length === 0 || buffer.length > 10 * 1024 * 1024) {
        return next(new AppError('File size must be between 1 byte and 10 MB.', 400, 'INVALID_FILE_SIZE'));
      }

      await fs.promises.mkdir(env.uploadDir, { recursive: true });
      const storedName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
      const filePath = path.join(env.uploadDir, storedName);
      await fs.promises.writeFile(filePath, buffer);

      const extractedText = extractTextFromUploadedFile(buffer, req.body.mimeType, req.body.fileName);
      const chunks = chunkModuleText(mod.title, extractedText);

      const savedFile = await prisma.$transaction(async (tx) => {
        const file = await tx.moduleFile.create({
          data: {
            moduleId: mod.id,
            originalName: path.basename(req.body.fileName),
            storedName,
            filePath,
            mimeType: req.body.mimeType,
            sizeBytes: buffer.length,
            extractedText: extractedText.slice(0, 50000),
            uploadedById: req.user!.id
          }
        });

        if (chunks.length > 0) {
          await tx.moduleChunk.createMany({
            data: chunks.map((content, idx) => ({
              moduleId: mod.id,
              fileId: file.id,
              chunkIndex: idx,
              content,
              keywords: extractKeywords(content),
              tokenEstimate: Math.ceil(content.length / 4)
            }))
          });
        }
        return file;
      });

      const fileChunks = await prisma.moduleChunk.findMany({
        where: { fileId: savedFile.id },
        select: { id: true, moduleId: true, content: true }
      });
      await indexModuleChunkEmbeddings(fileChunks);

      res.status(201).json({ success: true, data: savedFile });
    } catch (err) {
      next(err);
    }
  }
);

coursesRouter.get('/modules/files/:fileId/download', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const file = await prisma.moduleFile.findUnique({
      where: { id: req.params.fileId },
      include: { module: true }
    });
    if (!file) return next(new AppError('File not found', 404, 'NOT_FOUND'));

    if (req.user!.role === 'STUDENT') {
      const enrolled = await prisma.studentEnrollment.findUnique({
        where: {
          studentId_courseId: { studentId: req.user!.studentProfileId!, courseId: file.module.courseId }
        }
      });
      if (!enrolled) return next(new AppError('Unauthorized file access.', 403, 'FORBIDDEN'));
    }

    if (!fs.existsSync(file.filePath)) {
      return next(new AppError('Stored file is no longer available on disk.', 404, 'FILE_MISSING'));
    }
    res.download(file.filePath, file.originalName);
  } catch (err) {
    next(err);
  }
});

// Student: Update progress for a module (NEVER auto-issues certificate!)
coursesRouter.post(
  '/modules/:moduleId/progress',
  requireRoles('STUDENT'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const mod = await prisma.learningModule.findUnique({ where: { id: req.params.moduleId } });
      if (!mod || !mod.isPublished) return next(new AppError('Module not found', 404, 'NOT_FOUND'));

      const studentId = req.user!.studentProfileId!;
      const enrollment = await prisma.studentEnrollment.findUnique({
        where: { studentId_courseId: { studentId, courseId: mod.courseId } },
        include: { course: true }
      });
      if (!enrollment) return next(new AppError('You are not enrolled in this course.', 403, 'NOT_ENROLLED'));

      const completed = Boolean(req.body.completed ?? true);
      const timeSpent = Math.max(0, Number(req.body.timeSpentMinutes || 10));

      const result = await prisma.$transaction(async (tx) => {
        const progress = await tx.learningProgress.upsert({
          where: { studentId_moduleId: { studentId, moduleId: mod.id } },
          update: {
            status: completed ? 'COMPLETED' : 'IN_PROGRESS',
            progressPct: completed ? 100 : 50,
            timeSpentMinutes: { increment: timeSpent },
            completedAt: completed ? new Date() : null,
            lastAccessedAt: new Date()
          },
          create: {
            enrollmentId: enrollment.id,
            studentId,
            moduleId: mod.id,
            status: completed ? 'COMPLETED' : 'IN_PROGRESS',
            progressPct: completed ? 100 : 50,
            timeSpentMinutes: timeSpent,
            completedAt: completed ? new Date() : null
          }
        });

        const totalModules = await tx.learningModule.count({
          where: { courseId: mod.courseId, isPublished: true }
        });
        const completedModules = await tx.learningProgress.count({
          where: { enrollmentId: enrollment.id, status: 'COMPLETED' }
        });

        const overallPct = totalModules > 0 ? Math.min(100, Math.round((completedModules / totalModules) * 100)) : 0;
        const meetsRequirement = completedModules >= enrollment.course.minModulesRequired && overallPct >= 100;

        const updatedEnrollment = await tx.studentEnrollment.update({
          where: { id: enrollment.id },
          data: {
            overallProgressPct: overallPct,
            status: meetsRequirement ? 'COMPLETED' : 'ACTIVE',
            completedAt: meetsRequirement ? new Date() : null
          }
        });

        // Create/update eligibility record ONLY to ELIGIBLE — NEVER auto-issue certificate!
        const existingReq = await tx.certificateRequest.findUnique({ where: { enrollmentId: enrollment.id } });
        if (!existingReq) {
          await tx.certificateRequest.create({
            data: {
              enrollmentId: enrollment.id,
              studentId,
              courseId: mod.courseId,
              status: meetsRequirement ? 'ELIGIBLE' : 'NOT_ELIGIBLE',
              eligibilitySnapshot: {
                completedModules,
                totalModules,
                requiredModules: enrollment.course.minModulesRequired,
                overallProgressPct: overallPct
              }
            }
          });
        } else if (existingReq.status === 'NOT_ELIGIBLE' || existingReq.status === 'ELIGIBLE' || existingReq.status === 'REJECTED') {
          await tx.certificateRequest.update({
            where: { id: existingReq.id },
            data: {
              status: meetsRequirement ? (existingReq.status === 'REJECTED' ? 'REJECTED' : 'ELIGIBLE') : 'NOT_ELIGIBLE',
              eligibilitySnapshot: {
                completedModules,
                totalModules,
                requiredModules: enrollment.course.minModulesRequired,
                overallProgressPct: overallPct
              }
            }
          });
        }

        return { progress, enrollment: updatedEnrollment, overallPct, completedModules, totalModules, meetsRequirement };
      });

      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);
