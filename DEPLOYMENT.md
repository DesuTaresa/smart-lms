# SmartLMS Deployment Guide (Development & Production)

## Production Build Verification

Build all three services independently:

```bash
cd /home/dase/Desktop/smart-lms/backend && npm run build
cd /home/dase/Desktop/smart-lms/student-frontend && npm run build
cd /home/dase/Desktop/smart-lms/management-frontend && npm run build
```

## Production Process Setup

1. **PostgreSQL & Migrations**
   - Provision PostgreSQL 15+ and configure `DATABASE_URL` in `backend/.env`.
   - Run `npx prisma migrate deploy` (or `npx prisma db push`) and `npx prisma db seed` once.
   - Use a strong 64+ character `JWT_SECRET` and set `NODE_ENV=production`.
   - Optionally set `GEMINI_API_KEY` for cloud Gemini RAG (if omitted, SmartLMS automatically runs offline Local RAG).

2. **Start Production Services (Reverse Proxy / Process Manager e.g. PM2 or systemd)**
   - **Backend (`api.yourdomain.com`, port `4000`)**: `npm --prefix backend run start`
   - **Student Portal (`learn.yourdomain.com`, port `3000`)**: `npm --prefix student-frontend run start`
   - **Management Portal (`manage.yourdomain.com`, port `3001`)**: `npm --prefix management-frontend run start`

3. **CORS & URL Alignment**
   - Set `STUDENT_FRONTEND_URL` and `MANAGEMENT_FRONTEND_URL` in `backend/.env` to match the public origins serving Student and Management frontends.
   - Set `NEXT_PUBLIC_API_URL` in both frontends to point to the centralized backend API `/api` base URL.
