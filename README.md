# SmartLMS — Smart Student Learning, Training Management & Certificate Verification System

## System Architecture (3 Independent Services)

SmartLMS strictly separates the Student Portal, Management Portal, and Centralized API Server:

1. **Backend API (`backend/`, port `4000`)** — Express + TypeScript + Prisma + PostgreSQL
   - Centralized authentication, strict role-email validation (`@student.dev`, `@trainer.dev`, `@admin.dev`, `@superadmin.dev`), RBAC & Super Admin permission checks
   - Course, learning module, file upload, and RAG text-chunk indexing
   - Skill categories & skill-based trainer recommendation engine
   - **Administrator-gated certificate workflow** (`NOT_ELIGIBLE` -> `ELIGIBLE` -> `PENDING_VERIFICATION` -> `APPROVED`/`REJECTED` -> `CERTIFICATE_ISSUED`)
   - PDFKit certificate generator with embedded pure-TS ISO/IEC 18004 QR verification code + public registry `/api/verify/:code`
   - Hybrid RAG AI Assistant (Gemini API when `GEMINI_API_KEY` is configured + grounded local TF-IDF RAG fallback + Multilingual Website FAQ)

2. **Student Frontend (`student-frontend/`, port `3000`)** — Next.js 14 App Router
   - Dedicated portal for Students (`/login`, `/register`, `/forgot-password`, `/reset-password`, `/dashboard`, `/modules`, `/assistant`, `/certificates`, `/qr-code`, `/verify`, `/profile`)
   - Full multilingual support (**English**, **Afaan Oromoo**, **Amharic**) persisted in database & browser storage

3. **Management Frontend (`management-frontend/`, port `3001`)** — Next.js 14 App Router
   - Dedicated portal for **Trainer**, **Admin**, and **Super Admin** (`/login`, `/register-trainer`, `/trainer/*`, `/admin/*`, `/superadmin/*`)
   - Trainer registration with multi-category technical skills selection, Admin skill-matched trainer assignment, Certificate review queue, Student QR regeneration, and Super Admin provisioning + permission management + audit logs

---

## Prerequisites

- **Node.js** `20+` and **npm** `10+`
- **PostgreSQL** `15+` running locally (default database: `smart_lms` at `localhost:5432`)

---

## Installation & Database Setup

### 1. Create the PostgreSQL Database

```bash
createdb smart_lms
```

### 2. Configure Environment Variables

Check `.env` files (pre-populated from `.env.example`):
- `backend/.env` (`DATABASE_URL`, `JWT_SECRET`, `PORT=4000`, `STUDENT_FRONTEND_URL=http://localhost:3000`, `MANAGEMENT_FRONTEND_URL=http://localhost:3001`, optional `GEMINI_API_KEY`)
- `student-frontend/.env.local` (`NEXT_PUBLIC_API_URL=http://localhost:4000/api`)
- `management-frontend/.env.local` (`NEXT_PUBLIC_API_URL=http://localhost:4000/api`)

### 3. Generate Prisma Client, Push Schema & Seed Demo Accounts

```bash
cd backend
npm install
npm run prisma:generate
npm run prisma:push
npm run prisma:seed
```

---

## Running with 3 Development Terminals

Open **3 separate terminals** from `/home/dase/Desktop/smart-lms`:

**Terminal 1 — Backend API (`http://localhost:4000`)**
```bash
cd /home/dase/Desktop/smart-lms/backend
npm run dev
```

**Terminal 2 — Student Frontend (`http://localhost:3000`)**
```bash
cd /home/dase/Desktop/smart-lms/student-frontend
npm run dev
```

**Terminal 3 — Management Frontend (`http://localhost:3001`)**
```bash
cd /home/dase/Desktop/smart-lms/management-frontend
npm run dev
```

---

## Seeded Development Accounts & OpenAPI Docs

- Interactive OpenAPI / Swagger Docs: `http://localhost:4000/api/docs` (JSON schema: `/api/openapi.json`)
- Seeded local test credentials are documented privately in [DEV_CREDENTIALS.md](DEV_CREDENTIALS.md) and are never displayed on any login screen.
