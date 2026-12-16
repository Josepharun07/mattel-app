# Mattel Infrastructures

Office software for one construction company. Staff sign in and keep the company records in PostgreSQL: clients, projects, GST invoices, inventory, tool rentals, attendance, payroll, subcontracts, resort leases, equipment, employees, approvals, and company settings.

The first account is created when the server starts. Its email and password come from `ADMIN_USERNAME` and `ADMIN_PASSWORD`. Owner and super admin open the full office. Other people see the pages on their access role.

## Requirements

- Node.js 22 or newer
- npm
- Docker, for the local Postgres service

## Setup

From this directory:

```bash
cp .env.example .env
```

Replace every example value in `.env`. Use a real admin password of at least 8 characters. Do not commit `.env`.

`docker-compose.yml` also reads `POSTGRES_DB`. Add it to `.env` before starting Postgres. Next.js reads `.env` and `.env.local`. Docker Compose reads `.env`.

```bash
npm install
npm run db:up
npm run db:push
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and sign in with `ADMIN_USERNAME` and `ADMIN_PASSWORD`.

`npm run db:seed` loads sample rows into an empty database. Skip it when the database already has company data.

Object storage and mail are optional. Branding uploads use the S3 settings in `.env`. Employee mail uses `SMTP_HOST` and `SMTP_FROM` when those are set. When `NEON_AUTH_BASE_URL` is set, startup also creates the same super-admin login in Neon Auth.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Next.js development server |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm test` | Vitest |
| `npm run lint` | ESLint |
| `npm run db:up` | Start Postgres 16 in Docker |
| `npm run db:push` | Push the Drizzle schema to `DATABASE_URL` |
| `npm run db:generate` | Write a SQL migration from `db/schema.ts` |
| `npm run db:seed` | Insert sample accounts and records |

## Layout

`app/` is the route map. A page loads data and renders a screen. `controllers/` are the server actions. `models/` and `lib/persistence/` talk to PostgreSQL through Drizzle. `views/` are the screens. `lib/engines/` holds invoice, payroll, inventory, rental, and subcontract calculations. `drizzle/` holds the SQL migrations.

## Access

Built-in roles are super admin, admin, owner, driver, construction employee, and agriculture employee. Each role has a page list. Job titles on a staff record do not open screens. A vendor or client session stays on the portal and does not enter the office.

Company profile, bank details, branding, units, and invoice defaults are edited in Settings and stored in `system_settings`.
