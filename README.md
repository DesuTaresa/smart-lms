# SmartLMS — Intelligent AI-Powered Learning Management & Certificate Verification Platform

![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?logo=node.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-14%20App%20Router-000000?logo=next.js&logoColor=white)
![Express](https://img.shields.io/badge/Express.js-REST%20API-404D59?logo=express&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Prisma%20ORM-336791?logo=postgresql&logoColor=white)
![Languages](https://img.shields.io/badge/i18n-EN%20%7C%20OM%20%7C%20AM-2563EB)
![License](https://img.shields.io/badge/License-MIT-059669)

## 1. Project Overview

**SmartLMS** is a full-stack, multi-portal e-learning, training management, and cryptographic certificate verification platform designed for real programming education. Built with strict portal separation between **Students** and **Management** (Trainers, Administrators, and Super Administrators), it unites rich freeCodeCamp/W3Schools-style structured lessons, an isolated multi-language coding playground, an intelligent AI learning tutor with weak-area personalization, live online classes with server-verified QR attendance, mandatory practical final projects, and verifiable PDF + QR credentials.

---

## 2. Project Objectives

- Deliver **complete, beginner-to-advanced lessons** (17 structured parts per lesson) across 20 technology courses and 8 guided learning paths.
- Provide **real interactive practice**: in-browser HTML/CSS/JS live preview, isolated multi-language execution sandbox, lesson quizzes, and comprehensive final exams.
- Offer an **intelligent AI learning assistant** capable of answering general academic/programming questions, grounding responses in uploaded course modules, generating personalized practice questions, and analyzing weak areas.
- Enforce **demonstrated practical skill before certification**: students receive a tailored final project after coursework and exams and earn a PDF + QR certificate only after project approval.
- Maintain **strong security and role separation** with backend-enforced RBAC, student registered-name protection, multilingual support (English, Afaan Oromoo, Amharic), and full audit logging.

---

## 3. Main Features

| Feature Area | Key Capabilities |
|---|---|
| **20-Course Curriculum & 8 Learning Paths** | HTML, CSS, RWD, JavaScript, Python, C, C++, Java, PHP, SQL, React.js, Node.js, Full-Stack Web, DSA, CS Fundamentals, Cybersecurity, AI/RAG, Machine Learning, Software Engineering, and Mobile Development. |
| **17-Part Structured Lessons** | Introduction, objectives, background, detailed what/why/how/where breakdown, step-by-step guide, terminology, practical examples, line-by-line code walkthroughs, real-world apps, common mistakes & fixes, best practices, exercises, takeaways, practice questions, video/docs resource, and end-of-lesson quiz. |
| **Interactive Coding Playground** | Live HTML/CSS/JS split preview plus isolated subprocess execution (with optional external `CODE_SANDBOX_URL`) for Python, JavaScript, C, C++, Java, and PHP. |
| **Live Classes & QR Attendance** | Trainer-controlled Jitsi Meet live sessions, enrolled-only access, server-clock 15-minute grace window (`PRESENT` / `LATE` / `ABSENT`), CSV & PDF attendance exports. |
| **Practical Final Projects** | Auto-assigned course capstone project after lessons + quizzes + final exam; supports GitHub URL, live URL, inline code snippet, and secure file uploads (ZIP, PDF, screenshots, source files). |
| **Cryptographic Certificate Verification** | PDFKit landscape certificates embedding ISO/IEC 18004 QR codes verified publicly at `/verify/[code]` with revocation tracking. |
| **Multilingual UX (i18n)** | Seamless switching across **English (`EN`)**, **Afaan Oromoo (`OM`)**, and **Amharic (`AM`)** with persisted database preferences and dark/light theme support. |

---

## 4. AI-Powered Learning Features

- **Hybrid Multi-Domain AI Tutor (`POST /api/ai/chat`)**: Uses configured LLM providers (`GEMINI_API_KEY` or `OPENAI_API_KEY`) backed by vector/TF-IDF RAG over authorized uploaded modules, Wikipedia/DuckDuckGo external search citations, deterministic math solver, and multilingual website FAQ. Clearly separates `[From Your Uploaded Learning Modules]` from `[General Knowledge & External Sources]`.
- **Explain This Lesson with AI (`POST /api/ai/explain-lesson`)**: On-demand explanations anchored to the current lesson across 7 modes: `simpler`, `detailed`, `examples`, `step_by_step`, `real_world`, `compare`, and `translate` (`EN` / `OM` / `AM`).
- **AI Practice Question Generator (`POST /api/ai/practice-questions`)**: Generates persisted sets of `MULTIPLE_CHOICE`, `TRUE_FALSE`, `FILL_BLANK`, `SHORT_ANSWER`, and `CODE_CHALLENGE` questions across `EASY`, `MEDIUM`, `DIFFICULT`, and `ADVANCED` levels.
- **Automated Grading & Sandbox Checking (`POST /api/ai/practice-questions/:setId/submit`)**: Evaluates coding questions inside the isolated sandbox (never relying solely on AI judgment), provides hints before reveal, encouraging feedback, explanations, and revision links.
- **Personalized Weak-Area Analyzer (`GET /api/ai/weak-areas`)**: Analyzes quiz and practice history to surface weak topics, improvement history, recommended revision lessons, and targeted next practice sets.
- **Verified Video & Docs Recommendations (`POST /api/ai/recommend-videos`)**: Suggests verified catalog/official docs resources and manual verification search links without fabricating unverified video IDs.

> **Security Note:** Private LLM keys (`GEMINI_API_KEY`, `OPENAI_API_KEY`) reside strictly in `backend/.env` and are never exposed in frontend bundles.

---

## 5. Student Portal Features (`student-frontend`, port `3000`)

- Professional public landing page, registration (`@student.dev`), login, forgot/reset password, and public certificate/QR verifier (`/verify`, `/verify/[code]`).
- Upgraded **Learning Dashboard** showing enrolled courses, progress bars, completed lessons, quiz averages, weak-area recommendations, assigned projects, and an exact **6-step Certificate Readiness Checklist**.
- **Interactive Course & Lesson Workspace** (`/courses/[id]`): 17-part structured lessons, video/docs player with fallback link, bookmark/resume tracking, **Explain This Lesson with AI** toolbar, inline **Generate Practice Questions** runner, embedded coding playground, and end-of-lesson quizzes/final exam.
- **Dedicated Practical Projects Dashboard** (`/projects`): 10-part project specification, rubric breakdown, multi-format submission & resubmission, automated check summary, AI review suggestions, and human trainer/admin evaluation feedback.
- **AI Assistant & Practice Workspace** (`/assistant`), **Live Classes** (`/live-classes`), **QR Attendance Scanner** (`/attendance`), **Certificates** (`/certificates`), **Student QR Identity** (`/qr-code`), and **Read-Only Registered Name Profile** (`/profile`).

---

## 6. Trainer Portal Features (`management-frontend`, port `3001`)

- Dedicated trainer registration (`/register-trainer`, `@trainer.dev`) with multi-category technical skill selection, specialization, experience, and bio.
- Assigned course overview (`/trainer`), live online class creation/scheduling/recording management (`/trainer/live-classes`), learning module & document uploads with automatic RAG indexing (`/trainer/modules`), attendance monitoring (`/trainer/attendance`), and student progress view (`/trainer/students`).
- **Project Review Queue** (`/admin/projects`): review submissions strictly for assigned courses, inspect uploaded artifacts & automated sandbox checks, score against rubric, request revisions with missing requirements, or approve (triggering automatic certificate eligibility check).

---

## 7. Administrator & Super Admin Portal Features (`management-frontend`, port `3001`)

- Platform Administrator: **Desalegn Taresa** (`0915350261`, `desalegntaresa@admin.dev`) — strictly scoped to Administrator views (never listed in Trainer views).
- Full student/trainer account management (`/admin/users`), including audit-logged student registered-name correction (`PATCH /api/users/students/:studentId/name`).
- Skill-matched trainer recommendations and course assignments (`/admin/courses`).
- **Curriculum, Video, Project & Certificate Rules Manager** (`/admin/curriculum`): manage lessons, edit/replace lesson videos using AI Video Recommendations, customize 10-field course Final Projects, and configure per-course certificate rules (`requireProjectForCertificate`, `requireFinalExamForCertificate`, `minQuizScorePct`, `certificateAutoIssue`).
- **Project Submissions Review Queue** (`/admin/projects`), **Attendance Analytics & Exports** (`/admin/attendance`), **Certificate Approval & Revocation** (`/admin/certificates`), **Student QR Regeneration** (`/admin/qr-codes`), and **Communications** (`/admin/communications`).
- **Super Admin Controls** (`/superadmin/*`): create/manage admins, assign granular permissions, manage trainer skill categories, inspect security audit logs, edit certificate templates, and configure platform settings.

---

## 8. Technology Stack

| Layer | Technologies |
|---|---|
| **Backend API** | Node.js 20+, Express.js, TypeScript, Prisma ORM 5.x, Zod, JWT, bcryptjs, Helmet, express-rate-limit, PDFKit, pure-TS ISO/IEC 18004 QR generator |
| **Database** | PostgreSQL 15+ (35+ normalized models with indexes, foreign keys, unique constraints, and transactions) |
| **Student Frontend** | Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS (dark/light mode), Lucide icons, custom i18n (`EN \| OM \| AM`), `qr-scanner` |
| **Management Frontend** | Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS (dark/light mode), Lucide icons, custom i18n (`EN \| OM \| AM`) |
| **AI & Sandbox** | Gemini API / OpenAI API (optional) + local TF-IDF/vector RAG embeddings + Wikipedia/DuckDuckGo citations + isolated subprocess runner (`python3`, `node`, `gcc`, `g++`, `javac`, optional `php`/external `CODE_SANDBOX_URL`) |
| **Testing** | Node native test runner (`tsx --test`) |

---

## 9. System Architecture Overview

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                         Unified Launcher (start.mjs)                    │
│                        npm run dev  /  npm start                        │
└──────────────┬─────────────────────────┬─────────────────────────┬──────┘
               │                         │                         │
   ┌───────────▼───────────┐ ┌───────────▼───────────┐ ┌──────────▼──────────┐
   │   Student Frontend    │ │  Management Frontend  │ │     Backend API     │
   │   Next.js 14 (:3000)  │ │   Next.js 14 (:3001)  │ │  Express + TS (:4000)
   │   Students & Public   │ │ Admin/SuperAdmin/     │ │  Auth, RBAC, RAG AI, │
   │   Landing + Verify    │ │ Trainer Dashboards    │ │  Sandbox, QR, PDF,   │
   └───────────┬───────────┘ └───────────┬───────────┘ │  Projects & Exams    │
               │       REST / JSON       │             └──────────┬──────────┘
               └────────────►────────────┘                        │
                                                       ┌──────────▼──────────┐
                                                       │  PostgreSQL + Disk  │
                                                       │  Prisma Models +    │
                                                       │  Uploads/Cert PDFs  │
                                                       └─────────────────────┘
```

---

## 10. Project Folder Structure

```text
smart-lms/
├── package.json              # Root scripts: dev, start, typecheck, test:backend, build
├── start.mjs                 # Unified concurrent launcher for API + both Next.js portals
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma             # Complete relational database schema
│   │   ├── curriculum-catalog.ts     # 20 courses, 8 learning paths, 5 achievements
│   │   ├── project-catalog.ts        # 20 tailored 10-field practical final projects
│   │   ├── lesson-types.ts           # TypeScript contracts for lessons & projects
│   │   ├── lesson-content-builder.ts # 17-part rich lesson generator & video source helper
│   │   ├── seed.ts                   # Idempotent seed (Super Admin, Desalegn Taresa, catalog)
│   │   └── cleanup-demo-users.ts     # Safe legacy demo user cleanup utility
│   ├── src/
│   │   ├── app.ts                    # Express middleware, CORS, Helmet, route mounting
│   │   ├── config/env.ts             # Environment variable loader
│   │   ├── lib/                      # prisma, jwt, password, qr, pdf, rag, aiTutor, sandbox, webSearch
│   │   ├── middleware/               # auth, rbac, validate, error handlers
│   │   └── modules/                  # auth, users, skills, courses, lessons, quizzes, playground,
│   │                                 # paths, search, attendance, projects, certificates, ai, analytics, docs
│   └── tests/smart-lms.test.ts       # Unit & domain verification suite
├── student-frontend/                 # Dedicated Student Next.js 14 portal (:3000)
└── management-frontend/              # Dedicated Management Next.js 14 portal (:3001)
```

---

## 11. Database Overview

Core normalized Prisma model groups stored in PostgreSQL:

- **Identity & RBAC:** `Role`, `Permission`, `RolePermission`, `User`, `StudentProfile`, `TrainerProfile`, `AdminProfile`, `AdminPermission`, `SuperAdminProfile`, `PasswordResetToken`, `AuditLog`, `LanguagePreference`
- **Skills & Assignments:** `SkillCategory`, `Skill`, `TrainerSkill`, `CourseRequiredSkill`, `TrainerAssignment`
- **Curriculum & Progress:** `Course`, `LearningModule`, `ModuleFile`, `ModuleChunk`, `DocumentEmbedding`, `Lesson` (with `structuredContent` JSON), `LessonVideo` (with `source`, `verified`, `durationLabel`), `LessonProgress`, `LessonBookmark`, `StudentEnrollment`, `LearningProgress`, `LearningPath`, `LearningPathCourse`, `Achievement`, `StudentAchievement`, `CodeSubmission`
- **Assessments & AI Practice:** `Quiz`, `QuizQuestion`, `QuizAttempt`, `AIConversation`, `AIMessage`, `PracticeQuestionSet`
- **Practical Projects:** `CourseProject`, `ProjectAssignment`, `ProjectSubmission`
- **Attendance & Live Classes:** `TrainingSession`, `SessionQrToken`, `AttendanceRecord`
- **Certificates & QR:** `CertificateTemplate`, `CertificateRequest`, `Certificate`, `QrCodeRecord`, `Notification`, `SystemSetting`

### Backup & Recovery Strategy
Use scheduled PostgreSQL logical dumps plus volume backups of `backend/uploads/` and `backend/storage/certificates/`:

```bash
pg_dump "$DATABASE_URL" > smart_lms_backup_$(date +%F).sql
tar -czf smart_lms_files_$(date +%F).tar.gz backend/uploads backend/storage/certificates
```

Restore safely onto a staging database with `psql "$DATABASE_URL" < backup.sql` and verify `/api/health` and certificate PDF checksums before switching production traffic.

---

## 12. Installation Prerequisites

- **Node.js** `20.x` or newer and **npm** `10.x` or newer
- **PostgreSQL** `15.x` or newer (local instance or managed cloud URL such as Neon, Supabase, or Render)
- Optional local runtimes for the isolated coding playground: `python3`, `gcc`, `g++`, `javac` (Java), `php` CLI (or configure an external `CODE_SANDBOX_URL`)

---

## 13. Environment Configuration

Copy each `.env.example` if needed and populate values securely (**never commit `.env` or `.env.local` files**):

### Backend (`backend/.env`)

| Variable | Purpose | Example / Default |
|---|---|---|
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://USER:PASSWORD@localhost:5432/smart_lms?schema=public` |
| `JWT_SECRET` | Strong random signing secret | Generate via `openssl rand -hex 32` |
| `JWT_EXPIRES_IN` | Token validity window | `7d` |
| `PORT` | Backend API port | `4000` |
| `STUDENT_FRONTEND_URL` | Allowed CORS origin & verification link host | `http://localhost:3000` |
| `MANAGEMENT_FRONTEND_URL` | Allowed CORS origin for management portal | `http://localhost:3001` |
| `UPLOAD_DIR` | Module & project attachment storage path | `./uploads` |
| `CERTIFICATES_DIR` | Generated PDF certificate directory | `./storage/certificates` |
| `GEMINI_API_KEY` | Optional Gemini API key (backend-only) | *(optional)* |
| `GEMINI_MODEL` | Optional Gemini model name | `gemini-2.0-flash` |
| `OPENAI_API_KEY` | Optional OpenAI API key (backend-only) | *(optional)* |
| `OPENAI_MODEL` | Optional OpenAI model name | `gpt-4o-mini` |
| `ENABLE_EXTERNAL_AI_SEARCH` | Enable Wikipedia/DuckDuckGo citations | `true` |
| `JITSI_DOMAIN` | Live class meeting server | `https://meet.jit.si` |
| `CODE_SANDBOX_URL` | Optional remote isolated code runner endpoint | *(optional)* |
| `SEED_ADMIN_PASSWORD` | Optional initial seed password for local setup | *(optional override)* |

### Student Portal (`student-frontend/.env.local`) & Management Portal (`management-frontend/.env.local`)

| Variable | Purpose | Example |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | Backend REST API base URL | `http://localhost:4000/api` |

---

## 14. Installation Instructions

```bash
git clone https://github.com/DesuTaresa/smart-lms.git
cd smart-lms

# Install dependencies for all three services
npm --prefix backend install
npm --prefix student-frontend install
npm --prefix management-frontend install

# Generate Prisma Client, push schema to PostgreSQL, and seed core catalog & admin accounts
cd backend
npm run prisma:generate
npm run prisma:push
npm run prisma:seed
cd ..
```

> **Note:** Seeding creates core roles, permissions, skill categories, the 20 courses (with 17-part lessons and 20 practical final projects), 8 learning paths, the Super Admin account, and Administrator **Desalegn Taresa** (`0915350261`). No predefined student or trainer demo accounts are seeded — new students and trainers register directly via their respective portal registration forms.

---

## 15. Official Application Startup

Start the entire SmartLMS platform (Backend API, Student Portal, and Management Portal) from the repository root using a **single unified command**:

```bash
# Development mode (hot reload with color-coded [BACKEND], [STUDENT], [MANAGEMENT] logs)
npm run dev
```

For production builds:

```bash
# Compile backend and both Next.js frontends
npm run build

# Start all three compiled services concurrently
npm start
```

| Service | Local URL | Purpose |
|---|---|---|
| **Backend API** | `http://localhost:4000` | Centralized REST API & OpenAPI Docs (`/api/docs`) |
| **Student Portal** | `http://localhost:3000` | Public landing page, learning workspace, AI tutor, projects & QR verification |
| **Management Portal** | `http://localhost:3001` | Trainer, Administrator & Super Administrator operations |

Stop all services cleanly anytime with `Ctrl+C`.

---

## 16. API Overview

Interactive OpenAPI documentation is served at `http://localhost:4000/api/docs` (raw schema: `/api/openapi.json`).

| Group | Base Path | Highlights |
|---|---|---|
| Health | `/api/health` | Service status and active AI mode |
| Authentication | `/api/auth` | Role-domain validated student/trainer registration, login, forgot/reset password |
| Users & RBAC | `/api/users` | Read-only student name lock, admin name correction, trainer approval, admin permissions |
| Skills & Matching | `/api/skills` | Skill categories CRUD & skill-based trainer recommendation |
| Courses & Modules | `/api/courses` | Course CRUD, enrollment, certificate eligibility rules, module uploads & RAG chunk indexing |
| Lessons & Videos | `/api/lessons` | 17-part structured lessons, bookmarks/resume, progress completion, video CRUD |
| Quizzes & Exams | `/api/quizzes` | Lesson quizzes, final exams, auto-grading, AI draft generation & publish review |
| Coding Playground | `/api/playground` | Isolated multi-language execution & challenge verification |
| Paths & Search | `/api/paths`, `/api/search` | 8 learning paths, global course/lesson/video/resource search |
| Live Classes & QR | `/api/attendance` | Jitsi live sessions, server-clock QR check-in (15-min grace), CSV/PDF export |
| Practical Projects | `/api/projects` | Auto-assigned capstones, secure uploads, sandbox/AI pre-review, trainer/admin evaluation |
| AI Tutor & Practice | `/api/ai` | Hybrid RAG chat, 7-mode lesson explainer, practice generator/grader, weak-area analyzer, video recommender |
| Certificates & Verify | `/api/certificates`, `/api/verify` | 6-condition readiness checklist, PDF + QR issuance, revocation, public verification |
| Analytics & System | `/api/analytics` | Role dashboards, notifications, audit logs, certificate templates, system settings |

---

## 17. Authentication and Security

- **Role-Specific Email Enforcement:** `@student.dev`, `@trainer.dev`, `@admin.dev`, `@superadmin.dev` validated on both frontend and backend (privileged roles cannot self-register publicly).
- **Password & Token Security:** `bcryptjs` password hashing (cost 12), signed JWT authentication verified against live PostgreSQL user status/roles on every request, SHA-256 hashed time-limited reset tokens invalidated after use.
- **No Exposed Credentials:** Management login never displays default emails or passwords.
- **Student Name Lock:** Students receive `403 STUDENT_NAME_LOCKED` if attempting to modify their registered name via UI or API; only authorized Administrators can perform audit-logged corrections.
- **Upload & Sandbox Safety:** Project attachments enforce extension allowlists (`.zip`, `.pdf`, `.png`, `.jpg`, `.jpeg`, `.webp`, source code), 15 MB per-file caps, randomized stored names, path-traversal protection, and ownership checks. Untrusted code executes only inside stripped-env isolated subprocesses (or `CODE_SANDBOX_URL`) with 5s timeout and 64 KB buffer limits.
- **API Hardening:** Helmet security headers, strict CORS allowlists, auth rate limiting, Zod schema validation, and immutable audit logs.

---

## 18. Course and Lesson Management

Each of the 20 courses contains structured modules, comprehensive **17-part lessons**, embedded/linked educational resources with honest source metadata, interactive coding challenges, end-of-lesson quizzes, a Final Examination, and a tailored **Practical Final Project**. Administrators and assigned trainers can edit lessons, attach/replace verified videos (assisted by AI Video Recommendations), upload PDF/DOCX/TXT notes indexed automatically for AI RAG, and publish reviewed quizzes.

---

## 19. Quiz and Examination System

Every lesson pairs directly with an automatically graded quiz supporting `MULTIPLE_CHOICE`, `TRUE_FALSE`, `FILL_BLANK`, `SHORT_ANSWER`, and `CODE_CHALLENGE` questions, instant feedback, detailed explanations, retakes, configurable passing scores, and saved attempt history. Draft AI-generated quizzes remain hidden from students until reviewed and published by a Trainer or Administrator. Passing all lesson quizzes and the Final Examination unlocks the student's Practical Final Project.

---

## 20. Practical Project and Certificate System

Completing lessons and quizzes alone **does not** issue a certificate. By default (`requireProjectForCertificate: true`), certificates are issued automatically **only when all 6 requirements pass**:

1. All mandatory course lessons completed
2. All required lesson quizzes passed
3. Final course examination passed (when required)
4. Tailored Practical Final Project automatically assigned and submitted
5. Project evaluation passed and explicitly `APPROVED` by a Trainer or Administrator (AI pre-review never auto-approves unverified work)
6. Per-course certificate eligibility rules satisfied (`certificateAutoIssue`, `minQuizScorePct`)

Once met, SmartLMS generates a landscape **PDFKit certificate** with a unique Certificate ID and embedded **ISO/IEC 18004 QR code** verifiable publicly at `/verify/[code]`.

---

## 21. Testing Instructions

Run automated tests, strict TypeScript checks, and production builds from the repository root:

```bash
# Run backend unit & integration test suite
npm run test:backend

# Typecheck backend, student-frontend, and management-frontend
npm run typecheck

# Full production build across all 3 services
npm run build
```

Verify the unified launcher syntax directly via:

```bash
node --check start.mjs
```

---

## 22. Troubleshooting

| Issue | Solution |
|---|---|
| `P1001: Can't reach database server` | Start PostgreSQL (`sudo service postgresql start`) and confirm `DATABASE_URL` host/port in `backend/.env`. |
| `P1000: Authentication failed` | Verify PostgreSQL username/password inside `backend/.env`. |
| `P1012: URL must start with postgresql://` | Replace any placeholder string in `DATABASE_URL` with a real `postgresql://...` URI. |
| AI chat returns offline fallback notice | Optional: configure `GEMINI_API_KEY` or `OPENAI_API_KEY` in `backend/.env` and restart `npm run dev`. |
| PHP playground reports runtime unavailable | Install `php-cli` on the host OS or configure an external `CODE_SANDBOX_URL`. |
| Changes to Prisma schema not reflected | Run `cd backend && npm run prisma:generate && npm run prisma:push && npm run prisma:seed`. |

---

## 23. Contribution Guidelines

1. Fork the repository and create a focused feature branch (`git checkout -b feat/your-feature`).
2. Keep changes minimal, typed, and aligned with existing module patterns.
3. Never commit `.env`, `.env.local`, uploaded files, generated PDFs, or private credentials.
4. Run `npm run test:backend`, `npm run typecheck`, and `npm run build` before opening a pull request.
5. Describe database schema or API contract updates clearly in your PR summary.

---

## 24. License

This project is released under the **MIT License**. See the repository license policy or contact the platform administrator (**Desalegn Taresa**, `0915350261`) for institutional deployment permissions.
