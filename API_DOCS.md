# SmartLMS REST API Documentation

Base URL: `http://localhost:4000/api`

All authenticated routes accept `Authorization: Bearer <JWT_TOKEN>` or `smart_lms_token` HTTP cookie.

---

## 1. Authentication & Recovery (`/api/auth`)

- `POST /api/auth/student/register` — Public student registration. Enforces `namefathername@student.dev`. Creates student profile + initial `STUDENT_IDENTITY` QR token.
- `POST /api/auth/trainer/register` — Public trainer registration. Enforces `namefathername@trainer.dev`. Requires non-empty `skillIds[]`, `experienceYears`, `specialization`, `bio`, `phone`.
- `POST /api/auth/login` — Body `{ email, password, portal?: "STUDENT" | "MANAGEMENT" }`. Verifies bcrypt password hash, active status, role/email match, and portal isolation.
- `GET /api/auth/me` — Returns authenticated user profile, role, saved language (`EN | OM | AM`), and active Admin permissions.
- `POST /api/auth/forgot-password` — Generates SHA-256 hashed, 30-minute single-use password reset token.
- `POST /api/auth/reset-password` — Validates token and resets password securely.
- `POST /api/auth/change-password` — Authenticated password update requiring `currentPassword`.

## 2. Users & Super Admin Governance (`/api/users`)

- `PATCH /api/users/me/profile` — Update own name, phone, cohort/bio (student), or specialization/availability (trainer).
- `PATCH /api/users/me/language` — Persist user language preference (`EN | OM | AM`).
- `GET /api/users/students` — Trainer (assigned students) / Admin (`MANAGE_STUDENTS`) / Super Admin list & search students.
- `PATCH /api/users/:id/status` — Admin / Super Admin toggle `isActive`.
- `GET /api/users/permissions` — List all granular system permissions.
- `GET /api/users/admins` — Super Admin list Admin accounts + permissions.
- `POST /api/users/admins` — Super Admin securely creates `@admin.dev` account with assigned permissions.
- `PUT /api/users/admins/:adminProfileId/permissions` — Super Admin updates Admin permissions.

## 3. Technical Skills & Trainer Assignment (`/api/skills`)

- `GET /api/skills/categories` — Public catalog of skill categories (`Frontend Development`, `Backend Development`, `Database Management`, `Other Technical Skills`) and skills.
- `POST /api/skills/categories` — Admin (`MANAGE_SKILLS`) / Super Admin create category.
- `POST /api/skills` — Admin (`MANAGE_SKILLS`) / Super Admin add new technical skill.
- `PUT /api/skills/trainer/me` — Trainer updates registered skills.
- `GET /api/skills/trainers/match?courseId=...&minExperience=...&available=true` — Scores and ranks trainers against a course's required skills (`matchScorePct`, active workload vs `maxWorkload`).

## 4. Courses, Modules, Files & Progress (`/api/courses`)

- `GET /api/courses` — Role-scoped list of courses with required skills, modules, assigned trainers, and student progress.
- `POST /api/courses` — Admin (`MANAGE_COURSES`) / Super Admin create course with `requiredSkillIds`.
- `POST /api/courses/:id/enroll` — Student enrolls in published course.
- `POST /api/courses/:id/assign-trainer` — Admin (`ASSIGN_TRAINERS`) / Super Admin assigns trainer, records match score, notifies trainer.
- `GET /api/courses/:id/modules` — Returns course modules + downloadable file metadata (requires enrollment for students).
- `POST /api/courses/:id/modules` — Assigned Trainer / Admin (`UPLOAD_MODULES`) / Super Admin creates module & indexes RAG text chunks.
- `POST /api/courses/modules/:moduleId/files` — Uploads attachment (`base64`), extracts text, stores on disk, indexes RAG chunks.
- `GET /api/courses/modules/files/:fileId/download` — Authorized file download.
- `POST /api/courses/modules/:moduleId/progress` — Student marks module complete; updates `overallProgressPct` and transitions eligibility to `ELIGIBLE` when complete (never auto-issues certificates).

## 5. Certificates, QR Codes & Verification (`/api/certificates`, `/api/verify`)

- `GET /api/certificates/my` — Student views course certificate eligibility status (`NOT_ELIGIBLE | ELIGIBLE | PENDING_VERIFICATION | APPROVED | REJECTED | CERTIFICATE_ISSUED`).
- `POST /api/certificates/request` — Student submits completed course for Admin verification (`PENDING_VERIFICATION`).
- `GET /api/certificates/requests` — Admin (`REVIEW_CERTIFICATES`) / Super Admin review queue.
- `POST /api/certificates/requests/:id/review` — `{ decision: "APPROVE" | "REJECT", rejectionReason? }`. Approving generates a PDFKit certificate with embedded verification QR + notifies student; Rejecting requires a reason.
- `GET /api/certificates/:id/download` — Download generated certificate PDF.
- `POST /api/certificates/:id/revoke` — Admin / Super Admin revokes certificate with reason.
- `GET /api/certificates/qr/my` — Student views personal identity & certificate QR SVGs.
- `GET /api/certificates/qr/students` — Admin (`GENERATE_QR`) lists student QR codes.
- `POST /api/certificates/qr/students/:studentId/regenerate` — Regenerates active `STUDENT_IDENTITY` QR token.
- `GET /api/verify/:code` — **Public** verification endpoint for QR tokens or certificate numbers.

## 6. Hybrid RAG AI Assistant (`/api/ai`)

- `GET /api/ai/conversations` & `GET /api/ai/conversations/:id` — Strict user-isolated AI conversation history.
- `POST /api/ai/chat` — Answers uploaded module questions via Gemini (`GEMINI_API_KEY`) or grounded local TF-IDF RAG fallback, plus multilingual SmartLMS Website Help.

## 7. Analytics, Notifications, Audit Logs & Templates (`/api/analytics`)

- `GET /api/analytics/overview` — Role-specific KPI dashboard summary.
- `GET /api/analytics/notifications`, `PATCH /api/analytics/notifications/:id/read`, `POST /api/analytics/notifications/send`.
- `GET /api/analytics/audit-logs` — Security & administrative audit trail.
- `GET /api/analytics/templates`, `PUT /api/analytics/templates/:id` — Certificate PDF template configuration.
- `GET /api/analytics/settings`, `PUT /api/analytics/settings` — Platform configuration & default language.
