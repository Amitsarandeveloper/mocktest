# CUET PG Mass Communication Mock Tests

A bilingual (English/Hindi) CBT mock-test platform for CUET PG Mass Communication, built with Next.js 16, Prisma and PostgreSQL.

## Requirements

- Node.js 20+
- No separate PostgreSQL installation is needed for local development. The repo uses `embedded-postgres`.

## First-time setup

```bash
npm install
cp .env.example .env   # Windows PowerShell: Copy-Item .env.example .env
```

Create the local database (terminal 1, leave it running):

```bash
npm run db:dev
```

This starts an embedded PostgreSQL 19 server on `127.0.0.1:55432`, creates a UTF-8 `cuet` database, and stores data in `.local/pgdata`.

In another terminal, apply migrations and seed demo data:

```bash
npm run db:setup
```

Then start the app:

```bash
npm run dev
```

Open <http://localhost:3000>.

### Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@cuet.local` | `Admin@12345` |
| Student | `student@cuet.local` | `Student@12345` |

The seed also creates the subject "Mass Communication", five topics, 12 bilingual questions and one published mock test.

## Everyday commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the app on port 3000 |
| `npm run db:dev` | Start the local embedded PostgreSQL server |
| `npm run db:setup` | Apply migrations, regenerate Prisma Client and seed |
| `npm run db:generate` | Regenerate Prisma Client only |
| `npm run db:studio` | Open Prisma Studio |
| `npm run test` | Run the Vitest suite |
| `npm run build` | Production build |

## Configuration

`.env` is created with the local development database URL:

```env
DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:55432/cuet?schema=public"
```

Supabase Auth and Google Drive are optional. When Supabase env vars are absent, the app uses local password accounts with scrypt hashes. The first registered account becomes `ADMIN`; every later account becomes `STUDENT`. On a seeded database, registrations are students — use the seeded admin to sign in.

To use a hosted PostgreSQL/Supabase database instead, point `DATABASE_URL` there and run `npx prisma migrate deploy`.

## PWA and offline behaviour

The service worker is registered only in production builds. During development it is skipped and any leftover registration is removed, so cached JavaScript chunks or RSC payloads can never serve stale code. In production it caches immutable `/_next/static` assets, the icons, the manifest and `offline.html`; HTML pages, API responses and RSC payloads always come from the network, and an offline navigation shows `offline.html`.

## Exam flow

- `POST /api/attempts` starts or resumes an attempt and returns the test with answers and solutions removed.
- Answers are saved per question to `POST /api/attempts/[id]/responses`; correctness is never exposed during the exam.
- The timer is server-authoritative through `TestAttempt.deadlineAt`. Expired attempts are finalized automatically.
- `POST /api/attempts/[id]/submit` scores once and is idempotent.
- `GET /api/attempts/[id]` returns a full review (all questions, correct options and bilingual solutions) only after submission.
