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
  - **Settings**: Late cutoff time, campus timezone (`Asia/Karachi` default), match threshold, Kiosk Unlock PIN, and Admin Password change.

## Architecture & Stack

- **Framework**: Next.js 16 (App Router) + React 19 + Tailwind CSS v4
- **Database**: PostgreSQL + Prisma ORM (`prisma/schema.prisma`)
- **Biometrics**: `@vladmandic/face-api` (local `/public/models`, WebGL acceleration, 68-point EAR blink liveness, 128-D descriptors)
- **Security**: HttpOnly JWT sessions with `admin` / `kiosk` scope separation (`jose`), AES-256-GCM embedding encryption, CSRF origin checks, PostgreSQL-backed login lockout, CSV/Excel formula injection neutralization

## Local Development

```bash
npm install
npx prisma generate
npx prisma db push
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
2. Push schema and seed initial data:
   ```bash
   npx prisma db push
   npm run db:seed
   ```
3. Build and run:
   ```bash
   npm run build
   npm run start
   ```
4. Health check: `GET /api/health` returns `200 OK` when PostgreSQL is reachable.

## Credit

Developed by **Adi Bin Sheraz**

- Email: `adi.binsheraz@gmail.com`
- Instagram: [@adibinsheraz](https://instagram.com/adibinsheraz)
- Sites: [adi3d.vercel.app](https://adi3d.vercel.app) · [adisocial.vercel.app](https://adisocial.vercel.app)
