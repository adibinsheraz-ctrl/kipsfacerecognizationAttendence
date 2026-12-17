# Kips College G-9 Face Recognition Attendance

Face recognition attendance kiosk, student lookup portal, and academic operations console for **Kips College G-9**. Admins organize departments, courses, and classes and enroll people with multi-angle facial captures. The kiosk verifies real presence via strict blink liveness, confirms identity with an **"Are you sure?"** check, enforces campus late-cutoff rules, and encrypts 128-D descriptors at rest with AES-256-GCM.

## Key Features

- **Attendance Kiosk (`/kiosk`)**: Live camera face recognition with strict blink-based anti-spoofing, multi-face rejection, two-step **"Are you sure?"** student confirmation popup, audio cues, and **Kiosk Lock** mode (blocks `/admin` access until unlocked via Kiosk PIN or admin password).
- **Student Self-Check Portal (`/portal`)**: Public roll-number lookup showing 30-day attendance rate, academic standing, and recent scan history.
- **Admin Operations (`/admin`)**:
  - **Overview**: Attendance summary, 7-day trend chart, recent scans, **<75% Shortage Watchlist**, and sign-in audit log.
  - **Departments & Classes**: Full Department → Course → Class hierarchy, student transfers, printable class register (`Print Register`), and Excel/CSV class reports.
  - **People**: Multi-angle face enrollment, duplicate-face enrollment guard, reference photo cropper, and live search.
  - **Attendance & Daily Roll Call**: Scan log filtering, inline status edits (`Present` / `Late` / `Absent`), manual entry, and one-click **Mark Unmarked Absent**.
  - **Reports**: Attendance rates for the **whole college**, a **department**, or a **class**. Click a department or class row to drill down. Download a styled **Excel report** (executive summary, KPI cards, breakdown, student roster, attendance logs) or CSV for any scope and timeframe.
  - **Settings**: Late cutoff time, campus timezone (`Asia/Karachi` default), match threshold, Kiosk Unlock PIN, Admin Password change, and full **Data Backup** download.
  - **Sign-In Activity**: Locked by default. The admin must enter the admin password to see it. Wrong passwords are rate limited (5 tries per 5 minutes) and logged.

## Architecture & Stack

- **Framework**: Next.js 16 (App Router) + React 19 + Tailwind CSS v4
- **Database**: PostgreSQL + Prisma ORM (`prisma/schema.prisma`)
- **Biometrics**: `@vladmandic/face-api` (local `/public/models`, WebGL acceleration, 68-point EAR blink liveness, 128-D descriptors)
- **Security**: HttpOnly JWT sessions with `admin` / `kiosk` scope separation (`jose`), AES-256-GCM embedding encryption, CSRF origin checks, PostgreSQL-backed login lockout, CSV/Excel formula injection neutralization

## Local Development

```bash
npm install
npx prisma generate
npm run db:migrate   # applies prisma/migrations (use `npx prisma db push` for quick local setup)
npm run db:seed
npm run dev
```

Run tests, lint, and type checks:

```bash
npm test
npm run lint
npx tsc --noEmit
```

## Production Deployment

1. Configure environment variables (see `.env.example`):
   - `DATABASE_URL` (PostgreSQL connection string)
   - `JWT_SECRET` (cryptographically random 64-char hex secret)
   - `EMBEDDING_KEY` (cryptographically random 64-char hex AES-256 key)
   - `NEXT_PUBLIC_APP_URL` (canonical HTTPS origin)
   - Optional for initial seeding: `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`
2. Apply migrations and seed initial data:
   ```bash
   npm run db:migrate
   npm run db:seed
   ```
3. Build and run:
   ```bash
   npm run build
   npm run start
   ```
4. Health check: `GET /api/health` returns `200 OK` when PostgreSQL is reachable.

## Backup and Restore

- **Download backup**: In Admin → Settings, click **Download Backup** (or call `GET /api/backup` as an admin). The JSON file contains all people, encrypted face data, classes, attendance, settings, and logs. Keep it private.
- **Restore backup** (replaces all current data):
  ```bash
  npm run db:restore -- path/to/kips-backup-YYYY-MM-DD.json
  ```
  The same `EMBEDDING_KEY` is needed to read restored face data.

## API Overview

- `GET /api/health` — database health check
- `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `POST /api/auth/change-password` — admin session
- `POST /api/attendance/mark` — kiosk face scan mark
- `GET /api/attendance`, `POST /api/attendance/roll-call`, `GET /api/attendance/export` — attendance records and reports
- `GET /api/attendance/report?scope=college|department|class&timeframe=weekly|monthly|yearly|all` — scoped attendance report (add `departmentId` or `classId`)
- `GET /api/attendance/report/export?scope=...&format=xlsx|csv` — scoped Excel/CSV report download
- `GET /api/portal/lookup` — public roll-number lookup
- `GET/POST/PATCH/DELETE /api/people`, `/api/academics/...` — people and class hierarchy
- `GET /api/stats` — dashboard overview data
- `GET /api/security/logs` — failed sign-in count only; `POST /api/security/logs` with `{ password }` — unlock and read sign-in activity
- `GET /api/backup` — full JSON backup (admin only)

## Credit

Developed by **Adi Bin Sheraz**

- Email: `adi.binsheraz@gmail.com`
- Instagram: [@adibinsheraz](https://instagram.com/adibinsheraz)
- Sites: [adi3d.vercel.app](https://adi3d.vercel.app) · [adisocial.vercel.app](https://adisocial.vercel.app)
