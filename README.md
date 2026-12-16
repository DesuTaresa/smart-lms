# SmartLMS — Intelligent Learning, Training Management & Certificate Verification Platform

**SmartLMS** is a full-stack, role-separated E-Learning Management System engineered for software development academies and technical training institutions. It combines a dedicated public-facing **Student Portal**, an isolated **Management Portal** (Trainer, Admin, Super Admin), and a centralized **REST API** backed by PostgreSQL + Prisma ORM.

---

## Architecture Overview (Three Independent Services)

SmartLMS isolates student learning workflows from administrative and instructional operations across three independently runnable services:

```mermaid
flowchart LR
  Student["Student Portal (Next.js :3000)"] -->|REST + JWT| API["Backend API (Express + Prisma :4000)"]
  Mgmt["Management Portal (Next.js :3001)"] -->|REST + JWT| API
  API --> DB[("PostgreSQL Database")]
  API --> AI["Hybrid AI Tutor (Gemini / OpenAI + External Search + Vector RAG)"]
  API --> Meet["Jitsi Meet Live Classrooms"]
```

| Service | Directory | Default Port | Audience & Purpose |
| --- | --- | --- | --- |
| **Backend API** | `backend/` | `4000` | Authentication, RBAC, PostgreSQL/Prisma data layer, Hybrid AI Tutor, QR attendance validation, PDF + QR certificates, OpenAPI docs |
| **Student Frontend** | `student-frontend/` | `3000` | Public landing page, student registration/login, learning modules, Jitsi live classes, camera QR attendance scanner, AI tutor, certificates & public credential verification |
| **Management Frontend** | `management-frontend/` | `3001` | Trainer skill registration, live online class control, module uploads, skill-based trainer assignment, certificate approval queue, student QR management, Super Admin permission & audit governance |

---

## Core Capabilities

### 1. Security, RBAC & Registration Governance
- **Four Strictly Enforced Roles**: `STUDENT`, `TRAINER`, `ADMIN`, and `SUPER_ADMIN` checked server-side on every protected endpoint via JWT + database role/permission lookups.
- **Role-Specific Email Enforcement**:
  - Students: `namefathername@student.dev` (self-registration on Student Portal)
  - Trainers: `namefathername@trainer.dev` (self-registration on Management Portal with required technical skills)
  - Admins (`@admin.dev`) & Super Admins (`@superadmin.dev`): Cannot self-register publicly; provisioned securely via database seeding or authorized Super Admin creation.
- **Student Registered Name Lock**: Students cannot edit their registered `fullName` via UI or direct `PATCH /api/users/me/profile` calls (`403 STUDENT_NAME_LOCKED`). Authorized Admins with `MANAGE_STUDENTS` permission can perform audit-logged name corrections (`PATCH /api/users/students/:studentId/name`).
- **No Exposed Credentials**: Management and Student login interfaces never ship or display seeded credentials.
- **Password Recovery**: Cryptographic SHA-256 hashed single-use reset tokens with 30-minute expiration (`/forgot-password`, `/reset-password`) and authenticated password changes.

### 2. General-Purpose Hybrid AI Learning Tutor
- **Multi-Domain Intelligence**: Answers questions across programming, mathematics, science, business, technology, and general academics using **Google Gemini** (`GEMINI_API_KEY`) or **OpenAI** (`OPENAI_API_KEY`), with an offline fallback knowledge engine and deterministic step-by-step math expression solver.
- **External Source Search & Citations**: Integrates Wikipedia REST and DuckDuckGo Instant Answer lookups (`ENABLE_EXTERNAL_AI_SEARCH=true`) returning clickable external reference links.
- **Course Material Vector RAG**: Extracts and chunks text from uploaded `.pdf`, `.docx`, `.txt`, `.md`, `.csv`, `.json`, and `.html` trainer materials into `ModuleChunk` and `DocumentEmbedding` records scored via cosine similarity.
- **Source Separation & Context**: Distinguishes `[From Your Uploaded Learning Modules]` from `[External Verified Sources]` / `[General Academic & Technical Knowledge]`, supports multi-turn follow-ups, and guides students on platform usage in **English**, **Afaan Oromoo**, and **Amharic**.

### 3. Trainer-Controlled Live Online Classes & Camera QR Attendance
- **Live Online Class Management**: Trainers schedule, edit/reschedule, publish, start, cancel, close, and post recording links strictly for courses where they hold an active assignment—integrated with auto-generated unpredictable **Jitsi Meet** rooms (or custom Zoom/Google Meet links).
- **Camera-Based QR Scanner (`qr-scanner`)**: Students open **Scan Attendance QR** to scan session QR codes using laptop or mobile cameras (with a validated token fallback when camera access is unavailable).
- **Server-Clock Attendance Rules**:
  - `Present`: Check-in before start or within the **15-minute grace period** calculated strictly on the backend server clock.
  - `Late`: Check-in more than 15 minutes after session start before closing.
  - `Absent`: Automatically recorded for enrolled students with no valid check-in once the session closes or expires.
- **Reporting & Auditability**: Unique `(sessionId, studentId)` database constraint prevents duplicate scans; Admins and Trainers can monitor real-time rosters and export **CSV** or **PDF** attendance reports.

### 4. Skill-Based Trainer Assignment & Admin-Verified Certificates
- **Trainer Skill Matching**: Categorized skills across Frontend, Backend, Database Management, and DevOps/Security with automated match percentage recommendations (`matchScorePct`) and workload balancing.
- **Administrator-Gated Certificate Issuance**: Completing course modules marks a student `ELIGIBLE`—certificates are **never** auto-issued. Students submit a verification request (`PENDING_VERIFICATION`), Admins approve or reject (with a mandatory reason), and approved requests generate an official **PDFKit** certificate containing a scannable **ISO/IEC 18004 QR verification code**.
- **Public Credential Registry**: Anyone can verify a certificate ID or QR token at `/verify` or `/api/verify/:code`.

### 5. Multilingual Support (i18n)
- Full internationalization across navigation, forms, buttons, notifications, and AI guidance in **English (`EN`)**, **Afaan Oromoo (`OM`)**, and **Amharic (`AM`, Ethiopic Unicode fonts)** persisted per user account.

---

## Technology Stack

- **Backend**: Node.js 20, Express, TypeScript, Prisma ORM (`@prisma/client`), Zod, `bcryptjs`, `jsonwebtoken`, `helmet`, `express-rate-limit`, `pdfkit`
- **Database**: PostgreSQL 15+
- **Frontends**: Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, `lucide-react`, `qr-scanner`
- **API Docs**: OpenAPI 3.0 & Interactive HTML Docs (`/api/docs`, `/api/openapi.json`)

---

## Repository Structure

```text
smart-lms/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma           # Normalized 30-model PostgreSQL schema
│   │   ├── seed.ts                 # Roles, permissions, skills, Super Admin, Admin & starter courses
│   │   └── cleanup-demo-users.ts   # Safe removal of legacy predefined demo students/trainers
│   ├── src/
│   │   ├── config/env.ts           # Typed environment configuration
│   │   ├── lib/                    # Auth helpers, audit logger, QR matrix, PDFKit, RAG, embeddings, webSearch
│   │   ├── middleware/             # JWT auth, role/permission RBAC, Zod validation, error handling
│   │   └── modules/                # auth, users, skills, courses, attendance, certificates, ai, analytics, docs
│   └── tests/smart-lms.test.ts     # Automated unit & security test suite (node:test via tsx)
├── student-frontend/               # Next.js 14 Student Portal (:3000)
├── management-frontend/            # Next.js 14 Trainer / Admin / Super Admin Portal (:3001)
├── API_DOCS.md                     # REST API endpoint reference
├── DEPLOYMENT.md                   # Production deployment checklist
└── package.json                    # Monorepo scripts (typecheck, build, test:backend)
```

---

## Local Development Setup

### Prerequisites
- **Node.js** `20+` and **npm** `10+`
- **PostgreSQL** `15+` running locally

### 1. Create the Database
```bash
sudo -u postgres psql -c "CREATE DATABASE smart_lms;"
```

### 2. Configure Environment Variables
Copy the example environment templates into place and customize credentials/keys:

```bash
cp backend/.env.example backend/.env
cp student-frontend/.env.example student-frontend/.env.local
cp management-frontend/.env.example management-frontend/.env.local
```

Key `backend/.env` variables:
| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string (e.g., `postgresql://user:pass@localhost:5432/smart_lms?schema=public`) |
| `JWT_SECRET` | Yes | Strong random secret (64+ characters in production) |
| `STUDENT_FRONTEND_URL` | Yes | Allowed CORS origin for Student Portal (default `http://localhost:3000`) |
| `MANAGEMENT_FRONTEND_URL` | Yes | Allowed CORS origin for Management Portal (default `http://localhost:3001`) |
| `GEMINI_API_KEY` | Optional | Google Gemini API key for cloud LLM + embeddings |
| `OPENAI_API_KEY` | Optional | OpenAI API key for GPT tutoring if preferred over Gemini |
| `ENABLE_EXTERNAL_AI_SEARCH` | Optional | Set `"true"` to enable Wikipedia & DuckDuckGo citations in the AI assistant |
| `JITSI_DOMAIN` | Optional | Jitsi Meet host URL (default `https://meet.jit.si`) |
| `SEED_ADMIN_PASSWORD` | Optional | Initial password used when running `prisma:seed` |

### 3. Install Dependencies, Migrate Schema & Seed Administrative Accounts
```bash
npm --prefix backend install
npm --prefix student-frontend install
npm --prefix management-frontend install

cd backend
npm run prisma:generate
npm run prisma:push
npm run prisma:seed
```

> **Note on Seeding**: Only the core `SUPER_ADMIN` and `ADMIN` accounts, RBAC permissions, technical skill categories, and starter courses are seeded. Students and Trainers register directly via the Student Portal (`/register`) and Management Portal (`/register-trainer`). If upgrading an older local database that contained legacy demo students or trainers, run `npm run prisma:cleanup-demos` inside `backend/`.

### 4. Run All Three Services (3 Separate Terminals)

- **Terminal 1 — Backend API (`http://localhost:4000`)**:
  ```bash
  cd backend && npm run dev
  ```
- **Terminal 2 — Student Portal (`http://localhost:3000`)**:
  ```bash
  cd student-frontend && npm run dev
  ```
- **Terminal 3 — Management Portal (`http://localhost:3001`)**:
  ```bash
  cd management-frontend && npm run dev
  ```

---

## Testing, Verification & API Documentation

Run all verification checks from the repository root:

```bash
# Run backend unit & security tests
npm run test:backend

# Typecheck backend, student-frontend, and management-frontend
npm run typecheck

# Build all three applications for production
npm run build
```

- Interactive Swagger / OpenAPI documentation: `http://localhost:4000/api/docs`
- OpenAPI JSON specification: `http://localhost:4000/api/openapi.json`
- Full endpoint guide: [API_DOCS.md](API_DOCS.md)

---

## Production Deployment

1. Provision a managed PostgreSQL database and set production `DATABASE_URL`, strong `JWT_SECRET`, `NODE_ENV=production`, `STUDENT_FRONTEND_URL`, and `MANAGEMENT_FRONTEND_URL` in `backend/.env`.
2. Set `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_STUDENT_APP_URL`, and `NEXT_PUBLIC_MANAGEMENT_APP_URL` in both frontend build environments to match your public HTTPS domains.
3. Run schema migration and build:
   ```bash
   cd backend && npx prisma generate && npx prisma db push && npm run build
   cd ../student-frontend && npm run build
   cd ../management-frontend && npm run build
   ```
4. Serve each service behind a reverse proxy (Nginx / Caddy / Cloud Load Balancer):
   - Backend API: `npm --prefix backend run start`
   - Student Frontend: `npm --prefix student-frontend run start`
   - Management Frontend: `npm --prefix management-frontend run start`

For additional production hardening guidance, see [DEPLOYMENT.md](DEPLOYMENT.md).
