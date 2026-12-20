# WorkConnect — Daily-Wage Job Platform

**Tagline:** *"Your Skills. Your Work. Your Future."*

WorkConnect is a full-stack web application connecting unskilled and semi-skilled daily-wage workers with nearby employers offering temporary, daily-wage, urgent, and short-term jobs across India, with English and Kannada (`ಕನ್ನಡ`) support.

---

## Architecture & Technology Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, React Router, Lucide React, Zod
- **Backend:** Node.js, Express, TypeScript, Zod, Helmet, CORS, HTTP-only session cookies + Bearer token support
- **Database:**
  - **PostgreSQL / Supabase** (`DB_CLIENT=postgres` with `DATABASE_URL`) — production schema and Row-Level Security migrations included in `server/migrations/postgres/`.
  - **SQLite (`node:sqlite`)** (`DB_CLIENT=sqlite`, default out-of-the-box local relational persistence at `server/data/workconnect.db`) — allows immediate local execution without external database credentials.
- **Matching Engine:** Explainable 100-point scoring (`server/src/services/matching.ts`) across Skills (40%), Distance (25% — Haversine when coordinates consented, locality matching or `unavailable` fallback), Availability & Date (20%), and Expected Daily Wage (15%).

---

## Project Structure

```text
workconnect/
├── .env.example
├── package.json
├── README.md
├── client/                  # React + Vite + Tailwind frontend
│   └── src/
│       ├── components/      # Navbar, Footer, VoiceSearchBar, JobCard, VerificationBadge, Modal
│       ├── context/         # AuthContext, LanguageContext, ToastContext
│       ├── lib/             # API client, Zod validation, Bengaluru locations, EN/KN i18n
│       └── pages/           # All 12 required pages + 404
└── server/                  # Express + TypeScript backend
    ├── migrations/
    │   ├── postgres/        # PostgreSQL schema + Supabase RLS policies
    │   └── sqlite/          # SQLite schema
    └── src/
        ├── db/              # Dual DB client, migration runner, demo data seeder
        ├── middleware/      # Session auth, role checks, Zod validation, rate limiter
        ├── routes/          # auth, profiles, jobs, applications, reviews, notifications
        ├── services/        # Smart job matching & audit/notification helpers
        └── tests/           # Automated end-to-end API & security integration tests
```

---

## Environment Variables

Copy `.env.example` to `.env` in the root directory and configure values as needed:

```env
PORT=4000
NODE_ENV=development
CLIENT_ORIGIN=http://localhost:5174,http://localhost:5173

# Database: 'sqlite' (default local file) or 'postgres' (PostgreSQL / Supabase)
DB_CLIENT=sqlite
SQLITE_PATH=./data/workconnect.db
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@db.YOUR_PROJECT.supabase.co:5432/postgres

# Security Secrets
SESSION_SECRET=replace-with-a-64-char-random-secret-in-production
VERIFIER_SECRET=replace-with-authorized-employer-verifier-secret
```

**Security Note:** Never commit `.env` or expose `DATABASE_URL`, `SESSION_SECRET`, `VERIFIER_SECRET`, or `SUPABASE_SERVICE_ROLE_KEY` in frontend `VITE_*` variables.

---

## Local Setup & Running

1. **Install dependencies** (root, server, and client):
   ```bash
   npm install
   npm --prefix server install
   npm --prefix client install
   ```

2. **Initialize database & seed demonstration jobs** (also runs automatically on server startup):
   ```bash
   npm run migrate
   npm run seed
   ```
   All seeded sample jobs cover 9 Bengaluru categories and are visibly marked `DEMO DATA — NOT A LIVE JOB`.

3. **Run development servers** (API on `http://localhost:4000`, Frontend on `http://localhost:5174`):
   ```bash
   npm run dev
   ```

4. **Production build & single-server start** (serves both built frontend and API on `http://localhost:4000`):
   ```bash
   npm run build
   npm run start
   ```

---

## Running Automated Tests

Run the full API, security, privacy, role-enforcement, and matching test suite:

```bash
npm test
```

The test suite runs against an isolated temporary SQLite database and verifies all core workflows: worker/employer registration & login, job persistence, role restrictions, private contact protection, duplicate application prevention, capacity limits, completion-gated reviews, employer verification security, and smart matching scores.

---

## Deployment Instructions

### 1. Database (Supabase / Managed PostgreSQL)
1. Create a PostgreSQL database (e.g. Supabase).
2. Run `server/migrations/postgres/001_initial_schema.sql` in the SQL editor (or set `DB_CLIENT=postgres` and `DATABASE_URL` and run `npm run migrate`).
3. Optionally apply `server/migrations/postgres/002_rls_policies.sql` if exposing tables directly via PostgREST.

### 2. Full-Stack Single-Origin Deploy (Vercel or Render / Docker)
- **Vercel (Frontend + Serverless Express API):** Uses root [`vercel.json`](./vercel.json) and [`api/index.ts`](./api/index.ts) with a persistent PostgreSQL database (`DB_CLIENT=postgres`, `DATABASE_URL` via Neon or Supabase).
- **Render / Docker:** Uses [`render.yaml`](./render.yaml) or [`deploy/Dockerfile`](./deploy/Dockerfile) to build and serve both `client/dist` and the Express API from one origin:
  1. Connect `https://github.com/SnehaG182007/WorkConnect` to **Render** or build with `docker build -f deploy/Dockerfile .`.
  2. Set `NODE_ENV=production`, `DB_CLIENT=postgres`, `DATABASE_URL`, `CLIENT_ORIGIN`, `SESSION_SECRET`, and `VERIFIER_SECRET`.
  3. Health check endpoint: `/api/health`.

### 3. Split Frontend Deploy (Vercel / Netlify) + Separate Backend
1. Deploy `server/` to Render/Railway and set `CLIENT_ORIGIN=https://your-frontend.vercel.app`.
2. Deploy `client/` to **Vercel** (uses [`client/vercel.json`](./client/vercel.json) for SPA routing) or **Netlify**, setting `VITE_API_URL=https://your-backend-domain.com`. The frontend automatically sends `Authorization: Bearer` tokens alongside cookies for cross-origin sessions.

---

## Live Deployment & Repository Status

- **Local Verified URL:** `http://localhost:4000`
- **GitHub Repository URL:** https://github.com/SnehaG182007/WorkConnect
- **Live Deployed URL:** *Vercel project linked (`billing-system3/workconnect`); awaiting Neon Marketplace terms acceptance & production deploy*

---

## Employer Verification Flow

New employers start as `unverified`. Submitting verification details moves them to `pending`. Only an authorized verifier calling `POST /api/profiles/employer/:employerId/verify` with the `X-Verifier-Key` header matching `VERIFIER_SECRET` can approve (`verified`) or reject (`rejected`) an employer account. Demo employers cannot be marked genuinely verified.
