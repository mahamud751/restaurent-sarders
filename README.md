# Sarder's Kitchen — Full-Stack Restaurant POS System

Complete modern Restaurant POS platform with a public website, full admin & staff web terminal, React Native CLI mobile app, and NestJS + Prisma + PostgreSQL + Swagger backend.

## Architecture

| Project | Folder | Stack | Local URL |
|---|---|---|---|
| **Backend API** | `backend/` | NestJS, Prisma, PostgreSQL 17, Swagger, Socket.IO, JWT | `http://localhost:4000/api` (Swagger: `http://localhost:4000/api/docs`) |
| **Web + Admin POS** | `web/` | Next.js (App Router), TypeScript, Tailwind CSS, Framer Motion, React Query, Recharts | `http://localhost:3000` |
| **Mobile POS App** | `mobile/` | React Native CLI, TypeScript, React Navigation, React Query, Zustand, Socket.IO | Android (`10.0.2.2:4000/api`) / iOS (`localhost:4000/api`) |
| **Shared Docs** | `docs/` | `API_CONTRACT.md`, `DESIGN_SYSTEM.md` | — |

## Seeded Login Credentials

| Role | Email | Password | Quick PIN |
|---|---|---|---|
| **ADMIN** | `admin@pos.com` | `admin123` | `1234` |
| **MANAGER** | `manager@pos.com` | `manager123` | `5678` |
| **CASHIER** | `cashier@pos.com` | `cashier123` | `1111` |
| **WAITER** | `waiter@pos.com` | `waiter123` | `2222` |
| **KITCHEN** | `kitchen@pos.com` | `kitchen123` | `3333` |

Sample promo codes: `WELCOME10` (10% off), `FLAT5` ($5 off), `VIP20` (20% off).

## Quick Start

### 1. Backend (`backend/`)
Local PostgreSQL database `restaurant_pos` is already migrated and seeded.
```bash
cd backend
npm run start:dev     # Dev mode (or: npm run build && npm run start:prod)
npm run seed          # Re-seed sample data (idempotent)
```
- Health check: `http://localhost:4000/api/health`
- Swagger UI: `http://localhost:4000/api/docs`

### 2. Website & Admin POS (`web/`)
```bash
cd web
npm run dev           # Dev mode (or: npm run build && npm run start)
```
- Public website: `http://localhost:3000` (`/`, `/menu`, `/reservation`)
- Staff login (Email or PIN pad): `http://localhost:3000/login`
- Admin & POS workspace: `http://localhost:3000/admin/dashboard`, `/admin/pos`, `/admin/kitchen`, `/admin/tables`, `/admin/orders`, `/admin/menu`, `/admin/customers`, `/admin/reservations`, `/admin/inventory`, `/admin/staff`, `/admin/discounts`, `/admin/expenses`, `/admin/reports`, `/admin/activity`, `/admin/settings`

### 3. React Native CLI App (`mobile/`)
```bash
cd mobile
npm start             # Metro bundler
npm run android       # Launch on Android emulator/device (uses JDK 17)
npm run ios           # Launch on iOS simulator (run `cd ios && pod install` first)
```
- Pre-built Android Debug APK: `mobile/android/app/build/outputs/apk/debug/app-debug.apk`
- You can change the API Server URL directly from the Login or Profile screen for physical devices on your LAN.
