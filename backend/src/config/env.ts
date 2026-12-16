import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

export const env = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: process.env.DATABASE_URL || '',
  jwtSecret: process.env.JWT_SECRET || 'smart-lms-dev-fallback-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  studentFrontendUrl: process.env.STUDENT_FRONTEND_URL || 'http://localhost:3000',
  managementFrontendUrl: process.env.MANAGEMENT_FRONTEND_URL || 'http://localhost:3001',
  uploadDir: path.resolve(process.cwd(), process.env.UPLOAD_DIR || './uploads'),
  certificatesDir: path.resolve(process.cwd(), process.env.CERTIFICATES_DIR || './storage/certificates'),
  geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
  openaiApiKey: (process.env.OPENAI_API_KEY || '').trim(),
  openaiModel: process.env.OPENAI_MODEL || 'gpt-4o-mini',
  enableExternalAiSearch: process.env.ENABLE_EXTERNAL_AI_SEARCH !== 'false',
  jitsiDomain: (process.env.JITSI_DOMAIN || 'https://meet.jit.si').replace(/\/+$/, ''),
  appName: process.env.APP_NAME || 'SmartLMS'
};
