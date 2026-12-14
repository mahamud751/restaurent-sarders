# Restaurant POS – Backend API

NestJS + Prisma + PostgreSQL + Socket.IO backend for the **Sarder's Kitchen** Restaurant POS system.

## Features

- **Authentication & RBAC**: JWT Bearer auth (7d expiry), email/password login, 4–6 digit PIN quick login, and role-based access control (`ADMIN`, `MANAGER`, `CASHIER`, `WAITER`, `KITCHEN`).
- **Core POS Modules**: Menu categories & items (with addons), dining tables & floor areas, customers & loyalty points, orders with server-side totals/tax/discount calculation, split/partial payments, refunds, cancellations, reservations, inventory & stock movements, discounts, expenses, settings, and activity logs.
- **Reports & Analytics**: Dashboard KPIs, sales time-series (`day`/`week`/`month`), top-selling items, category breakdown, payment methods, staff performance, and order types.
- **Realtime**: Socket.IO gateway at `/realtime` emitting `order:created`, `order:updated`, `order:status`, `table:updated`, `reservation:created`, and `inventory:low`.
- **Media Uploads**: Image uploads (`POST /api/uploads`, ≤ 5 MB) served statically at `/uploads/<filename>`.
- **OpenAPI / Swagger**: Interactive API documentation at `/api/docs` (JSON spec at `/api/docs-json`).

## Prerequisites

- Node.js 20+
- PostgreSQL 15+

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables:
   ```bash
   cp .env.example .env
   ```
   Edit `.env`:
   ```env
   DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/restaurant_pos?schema=public"
   PORT=4000
   JWT_SECRET="change-me-to-a-long-random-string"
   JWT_EXPIRES_IN="7d"
   PUBLIC_URL="http://localhost:4000"
   ```
3. Generate Prisma client, run migrations, and seed demo data:
   ```bash
   npx prisma generate
   npm run db:migrate
   npm run seed
   ```
4. Build and start:
   ```bash
   # Development (watch mode)
   npm run start:dev

   # Production
   npm run build
   npm run start:prod
   ```

## Available Scripts

| Script | Description |
|---|---|
| `npm run start:dev` | Start NestJS in watch mode |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm run start:prod` | Run compiled production server (`node dist/main`) |
| `npm run prisma:generate` | Regenerate Prisma Client |
| `npm run db:migrate` | Run Prisma migrations in development |
| `npm run db:deploy` | Apply migrations in production |
| `npm run db:reset` | Reset database and re-run migrations + seed |
| `npm run seed` | Seed idempotent demo data |

## Seeded Credentials

| Role | Email | Password | PIN |
|---|---|---|---|
| `ADMIN` | `admin@pos.com` | `admin123` | `1234` |
| `MANAGER` | `manager@pos.com` | `manager123` | `5678` |
| `CASHIER` | `cashier@pos.com` | `cashier123` | `1111` |
| `WAITER` | `waiter@pos.com` | `waiter123` | `2222` |
| `KITCHEN` | `kitchen@pos.com` | `kitchen123` | `3333` |

## Useful URLs

- **API Base**: `http://localhost:4000/api`
- **Health Check**: `http://localhost:4000/api/health`
- **Swagger UI**: `http://localhost:4000/api/docs`
- **OpenAPI JSON**: `http://localhost:4000/api/docs-json`
- **Static Uploads**: `http://localhost:4000/uploads/<filename>`
- **Socket.IO**: `http://localhost:4000/realtime`
