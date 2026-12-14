# Sarder's Kitchen POS — Web Frontend

Modern Next.js 16 App Router web application for the **Sarder's Kitchen** Restaurant POS system, featuring a public customer-facing website and a full-featured, real-time staff/admin POS workspace.

## Tech Stack

- **Framework:** Next.js 16 (App Router), React 19, TypeScript
- **Styling & Motion:** Tailwind CSS v4, Framer Motion, Plus Jakarta Sans, Light/Dark mode (`next-themes`)
- **Data & State:** TanStack React Query v5, Zustand (persisted auth, cart, UI prefs), Axios, Socket.IO Client
- **Forms & Validation:** React Hook Form + Zod v4
- **Charts & Icons:** Recharts, Lucide React, Sonner toasts

## Setup

```bash
cd web
npm install
```

### Environment Variables

Create `.env.local` (optional — defaults target `http://localhost:4000`):

```bash
NEXT_PUBLIC_API_URL=http://localhost:4000/api
NEXT_PUBLIC_SOCKET_URL=http://localhost:4000
```

## Scripts

```bash
npm run dev      # Start development server on http://localhost:3000
npm run build    # Create production build
npm run start    # Start production server on http://localhost:3000
npm run lint     # Run ESLint
```

## Routes

### Public Website (no login required)
- `/` — Landing page (hero, featured dishes, stats, about, testimonials, reservation CTA)
- `/menu` — Full searchable & filterable menu (categories, vegetarian/spicy filters)
- `/reservation` — Public table booking form (`POST /reservations/public`)
- `/login` — Staff login (Email/Password and Quick PIN pad)

### Admin & Staff Workspace (`/admin/*`)
- `/admin/dashboard` — Live KPIs, revenue area chart, top items, order-type & payment-method charts, low-stock & reservation alerts
- `/admin/pos` — Full-height POS terminal (category chips, item customization modal, cart, dine-in/takeaway/delivery, tables, customer search/quick-add, promo validation, split payments, printable receipt, active-order editing via `?orderId=` / `?tableId=`)
- `/admin/orders` — Paginated/filterable orders history with slide-over `OrderDrawer` (timeline, item status, payments, cancel, refund, receipt)
- `/admin/kitchen` — Kitchen Display System (PENDING / PREPARING / READY columns, live elapsed timers, sound & fullscreen toggles, Socket.IO live updates)
- `/admin/tables` — Floor plan grouped by area, table status actions, and CRUD management mode
- `/admin/reservations` — Date & status filtered reservations, table assignment, workflow buttons, CRUD
- `/admin/menu` — Menu items & categories management with image uploads and add-ons
- `/admin/customers` — Customer directory, loyalty points, and order history
- `/admin/inventory` — Stock levels, low-stock highlighting, stock movements (`IN`/`OUT`/`ADJUSTMENT`/`WASTE`), movement history
- `/admin/staff` — Staff accounts, role permissions, POS PINs, and performance stats
- `/admin/discounts` — Promo code management (`PERCENT` / `FIXED`)
- `/admin/expenses` — Operating expense logging and category/date filtering
- `/admin/reports` — Date-range analytics, sales series, category/payment/order-type breakdowns, staff performance, and CSV export
- `/admin/activity` — Paginated audit log (Admin only)
- `/admin/settings` — Restaurant settings & logo upload (Admin), plus My Profile & Change Password tabs for all staff
