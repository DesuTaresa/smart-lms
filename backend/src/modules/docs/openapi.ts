import { Router } from 'express';

export const docsRouter = Router();

export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'SmartLMS API Documentation',
    version: '2.0.0',
    description:
      'Centralized REST API for SmartLMS Web Development Training, Hybrid RAG AI Agent, QR Session Attendance, Skill-Based Trainer Assignment, and Admin-Verified Certificates.'
  },
  servers: [{ url: 'http://localhost:4000/api', description: 'Local Development API' }],
  paths: {
    '/health': { get: { summary: 'API Health & AI Mode Status', responses: { '200': { description: 'OK' } } } },
    '/auth/student/register': { post: { summary: 'Register Student (@student.dev)', responses: { '201': { description: 'Created' } } } },
    '/auth/trainer/register': { post: { summary: 'Register Trainer with Skills (@trainer.dev)', responses: { '201': { description: 'Created' } } } },
    '/auth/login': { post: { summary: 'Portal-isolated JWT Login', responses: { '200': { description: 'Authenticated' } } } },
    '/auth/forgot-password': { post: { summary: 'Request Password Reset Token', responses: { '200': { description: 'OK' } } } },
    '/auth/reset-password': { post: { summary: 'Reset Password with Token', responses: { '200': { description: 'Password reset' } } } },
    '/skills/categories': { get: { summary: 'List Technical Skill Categories', responses: { '200': { description: 'OK' } } } },
    '/skills/trainers/match': { get: { summary: 'Skill-Matched Trainer Recommendations', responses: { '200': { description: 'OK' } } } },
    '/courses': { get: { summary: 'List Role-Scoped Courses', responses: { '200': { description: 'OK' } } } },
    '/courses/{id}/assign-trainer': { post: { summary: 'Admin Assign Trainer to Course', responses: { '201': { description: 'Assigned' } } } },
    '/attendance/sessions': {
      get: { summary: 'List Training Sessions (auto-closes expired sessions)', responses: { '200': { description: 'OK' } } },
      post: { summary: 'Admin Create Training Session with Unique QR Token', responses: { '201': { description: 'Created' } } }
    },
    '/attendance/scan': { post: { summary: 'Student Scan Session QR (Server Clock Present/Late Rule)', responses: { '201': { description: 'Recorded' } } } },
    '/attendance/my': { get: { summary: 'Student Attendance Dashboard & History', responses: { '200': { description: 'OK' } } } },
    '/attendance/sessions/{id}/close': { post: { summary: 'Close Session & Auto-Mark Absent', responses: { '200': { description: 'Closed' } } } },
    '/attendance/sessions/{id}/export': { get: { summary: 'Export Attendance Report (CSV or PDF)', responses: { '200': { description: 'File stream' } } } },
    '/ai/chat': { post: { summary: 'Hybrid AI Learning Agent (General Web Dev + Module Vector RAG + Website Help)', responses: { '200': { description: 'AI Reply' } } } },
    '/certificates/request': { post: { summary: 'Student Request Certificate Verification', responses: { '201': { description: 'Pending Admin Verification' } } } },
    '/certificates/requests/{id}/review': { post: { summary: 'Admin Approve (Generate PDF+QR) or Reject Certificate Request', responses: { '200': { description: 'Reviewed' } } } },
    '/verify/{code}': { get: { summary: 'Public Certificate & QR Verification Registry', responses: { '200': { description: 'Verification Result' } } } }
  }
};

docsRouter.get('/openapi.json', (_req, res) => {
  res.json(openApiSpec);
});

docsRouter.get('/docs', (_req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>SmartLMS OpenAPI Docs</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 960px; margin: 2rem auto; padding: 0 1rem; background: #f8fafc; color: #0f172a; }
    .endpoint { background: #fff; border: 1px solid #cbd5e1; border-radius: 10px; padding: 0.9rem 1.1rem; margin-bottom: 0.75rem; }
    .method { display: inline-block; font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 6px; margin-right: 8px; background: #2563eb; color: #fff; text-transform: uppercase; }
    code { font-family: monospace; font-size: 13px; }
  </style>
</head>
<body>
  <h1>${openApiSpec.info.title} (v${openApiSpec.info.version})</h1>
  <p>${openApiSpec.info.description}</p>
  <p>OpenAPI JSON Schema: <a href="/api/openapi.json">/api/openapi.json</a></p>
  ${Object.entries(openApiSpec.paths)
    .map(([route, methods]) =>
      Object.entries(methods)
        .map(
          ([method, meta]) =>
            `<div class="endpoint"><span class="method">${method}</span><code>${route}</code> — ${(meta as { summary: string }).summary}</div>`
        )
        .join('')
    )
    .join('')}
</body>
</html>`);
});
