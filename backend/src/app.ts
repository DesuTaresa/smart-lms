import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { env } from './config/env';
import { authRouter } from './modules/auth/auth.routes';
import { usersRouter } from './modules/users/users.routes';
import { skillsRouter } from './modules/skills/skills.routes';
import { coursesRouter } from './modules/courses/courses.routes';
import { certificatesRouter, publicVerifyRouter } from './modules/certificates/certificates.routes';
import { aiRouter } from './modules/ai/ai.routes';
import { analyticsRouter } from './modules/analytics/analytics.routes';
import { attendanceRouter } from './modules/attendance/attendance.routes';
import { lessonsRouter } from './modules/lessons/lessons.routes';
import { quizzesRouter } from './modules/quizzes/quizzes.routes';
import { playgroundRouter } from './modules/playground/playground.routes';
import { pathsRouter } from './modules/paths/paths.routes';
import { searchRouter } from './modules/search/search.routes';
import { projectsRouter } from './modules/projects/projects.routes';
import { docsRouter } from './modules/docs/openapi';
import { errorHandler } from './middleware/error.middleware';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: [env.studentFrontendUrl, env.managementFrontendUrl],
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']
    })
  );
  app.use(cookieParser());
  app.use(express.json({ limit: '15mb' }));

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      success: true,
      service: 'smart-lms-backend',
      aiMode: env.geminiApiKey ? 'GEMINI_RAG_HYBRID' : 'LOCAL_RAG_OFFLINE',
      timestamp: new Date().toISOString()
    });
  });

  app.use('/api/auth', authLimiter, authRouter);
  app.use('/api/users', usersRouter);
  app.use('/api/skills', skillsRouter);
  app.use('/api/courses', coursesRouter);
  app.use('/api/certificates', certificatesRouter);
  app.use('/api/verify', publicVerifyRouter);
  app.use('/api/attendance', attendanceRouter);
  app.use('/api/lessons', lessonsRouter);
  app.use('/api/quizzes', quizzesRouter);
  app.use('/api/playground', playgroundRouter);
  app.use('/api/paths', pathsRouter);
  app.use('/api/search', searchRouter);
  app.use('/api/projects', projectsRouter);
  app.use('/api/ai', aiRouter);
  app.use('/api/analytics', analyticsRouter);
  app.use('/api', docsRouter);

  app.use(errorHandler);
  return app;
}
