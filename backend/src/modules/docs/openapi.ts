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
    '/users/me/profile': { patch: { summary: 'Update own permitted profile details (Students locked from modifying registered fullName)', responses: { '200': { description: 'Updated' }, '403': { description: 'Student name locked' } } } },
    '/users/students/{studentId}/name': { patch: { summary: 'Admin-only audit-logged student registered name correction', responses: { '200': { description: 'Corrected' } } } },
    '/attendance/sessions': {
      get: { summary: 'List Training / Live Online Class Sessions (enrolled-only for students)', responses: { '200': { description: 'OK' } } },
      post: { summary: 'Assigned Trainer or Admin Create Live Class Session with Jitsi Meet Room & QR Token', responses: { '201': { description: 'Created' } } }
    },
    '/attendance/sessions/{id}': { patch: { summary: 'Trainer/Admin Edit, Reschedule, or Attach Recording URL to Live Session', responses: { '200': { description: 'Updated' } } } },
    '/attendance/sessions/{id}/start': { post: { summary: 'Start Live Online Class Session and Notify Enrolled Students', responses: { '200': { description: 'Started' } } } },
    '/attendance/sessions/{id}/cancel': { post: { summary: 'Cancel Scheduled Live Session and Notify Enrolled Students', responses: { '200': { description: 'Cancelled' } } } },
    '/attendance/sessions/{id}/join': { post: { summary: 'Student Authorized Join Class (returns Jitsi Meeting URL & checks live attendance)', responses: { '200': { description: 'Meeting authorized' } } } },
    '/attendance/scan': { post: { summary: 'Student Scan Session QR (Server Clock Present/Late Rule)', responses: { '201': { description: 'Recorded' } } } },
    '/attendance/my': { get: { summary: 'Student Attendance Dashboard & History', responses: { '200': { description: 'OK' } } } },
    '/attendance/sessions/{id}/close': { post: { summary: 'Close Session & Auto-Mark Absent', responses: { '200': { description: 'Closed' } } } },
    '/attendance/sessions/{id}/export': { get: { summary: 'Export Attendance Report (CSV or PDF)', responses: { '200': { description: 'File stream' } } } },
    '/ai/chat': { post: { summary: 'General-Purpose AI Tutor (Multi-Domain + External Search Citations + Module Vector RAG + In-Lesson Context)', responses: { '200': { description: 'AI Reply' } } } },
    '/ai/explain-lesson': { post: { summary: 'Explain Current Lesson with AI (simpler, detailed, examples, step_by_step, real_world, compare, translate)', responses: { '200': { description: 'AI Explanation' } } } },
    '/ai/practice-questions': { post: { summary: 'Generate Personalized AI Practice Question Set (EASY/MEDIUM/DIFFICULT/ADVANCED)', responses: { '201': { description: 'Practice set saved' } } } },
    '/ai/practice-questions/my': { get: { summary: 'List Student Practice Question Sets & Scores', responses: { '200': { description: 'OK' } } } },
    '/ai/practice-questions/{setId}/submit': { post: { summary: 'Auto-Grade Practice Questions (with Isolated Sandbox Execution for Code)', responses: { '200': { description: 'Graded feedback' } } } },
    '/ai/weak-areas': { get: { summary: 'Personalized AI Weak-Area Analysis & Recommended Practice Plan', responses: { '200': { description: 'Analysis' } } } },
    '/ai/recommend-videos': { post: { summary: 'Verified Video & Official Documentation Recommendations', responses: { '200': { description: 'Recommendations' } } } },
    '/projects/my': { get: { summary: 'Student Assigned & Upcoming Practical Final Projects', responses: { '200': { description: 'OK' } } } },
    '/projects/course/{courseId}': {
      get: { summary: 'Course Practical Final Project Specification & Student Assignment', responses: { '200': { description: 'OK' } } },
      put: { summary: 'Admin or Assigned Trainer Create/Update Course Final Project', responses: { '200': { description: 'Saved' } } }
    },
    '/projects/{assignmentId}/submit': { post: { summary: 'Student Submit/Resubmit Practical Project (URLs, Code Snippet, ZIP/PDF/Source/Image Uploads)', responses: { '201': { description: 'Submitted' } } } },
    '/projects/submissions': { get: { summary: 'Trainer/Admin Project Submission Review Queue', responses: { '200': { description: 'OK' } } } },
    '/projects/submissions/{id}/review': { post: { summary: 'Trainer/Admin Evaluate & Approve/Request Revision/Reject Project (triggers 6-condition cert check)', responses: { '200': { description: 'Reviewed' } } } },
    '/certificates/my': { get: { summary: 'Student Certificate Readiness Checklist (6-condition) & Issued Certificates', responses: { '200': { description: 'OK' } } } },
    '/certificates/request': { post: { summary: 'Student Request Certificate Verification (gated by 6-condition readiness)', responses: { '201': { description: 'Pending Admin Verification' } } } },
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
