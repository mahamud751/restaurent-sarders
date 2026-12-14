# Web frontend conventions (read before writing pages)

Project: `/Users/pino/Documents/GitHub/websites/restaurent/web` — Next.js 16.5 App Router, React 19, TS, Tailwind v4, framer-motion 15, @tanstack/react-query 5, zod 4, react-hook-form 7 + @hookform/resolvers 7, recharts 3, lucide-react, sonner, date-fns 4.
Contract: `docs/API_CONTRACT.md`, design: `docs/DESIGN_SYSTEM.md`, model: `backend/prisma/schema.prisma` (repo root). NEVER edit `backend/` or `mobile/`.

NOTE: This Next.js version may differ from training data; docs are in `web/node_modules/next/dist/docs/`. cacheComponents is OFF.

## Rules
- Every admin page is a **client component** (`"use client"`) at `src/app/admin/<name>/page.tsx`, default export. Wrap content in `<PageContainer>` from `@/components/admin/admin-shell` and start with `<PageHeader title description actions />` from `@/components/ui`.
- If a page uses `useSearchParams`, wrap the inner component in `<Suspense>` in the default export.
- Admin layout already handles auth guard, role guard (via `NAV_ITEMS` in `src/lib/roles.ts`), sidebar/topbar, socket. Don't re-implement.
- Use the shared UI kit only: `import { Button, Input, Textarea, Select, Label, Field, Switch, Checkbox, Modal, Drawer, Overlay, Badge, OrderStatusBadge, PaymentStatusBadge, TableStatusBadge, ReservationStatusBadge, RoleBadge, Card, CardHeader, Skeleton, Spinner, EmptyState, CountUp, StatCard, PageHeader, Avatar, Table, THead, Th, Td, Tr, TableSkeleton, Pagination, Tabs, Chips, ConfirmDialog, ImageUpload, SmartImage, DateRangePicker, makeRange, rangeToParams, presetRange } from "@/components/ui"`. Read the component files in `src/components/ui/` for props before use.
  - `Field` uses a render prop: `<Field label="Name" error={errors.name?.message} required>{(id) => <Input id={id} {...register("name")} invalid={!!errors.name} />}</Field>`
  - `Modal` props: `open, onClose, title, description, footer, size ("sm"|"md"|"lg"|"xl"|"full")`. For forms put `<form id="x">` in body and `<Button type="submit" form="x">` in footer.
  - `Drawer` props: `open, onClose, title, description, footer, width, headerExtra`.
  - `Tr` accepts `index` for staggered row animation. Tables go inside `<Card className="overflow-hidden">`.
  - `Tabs<T>`: `value, onChange, items: {value,label,count?}[]`. `Chips<T>`: `value,onChange,items:{value,label,icon?}[]`.
- Data: `api` axios instance + `getErrorMessage`, `cleanParams`, `uploadFile` from `@/lib/api`. Query hooks/keys from `@/lib/queries` (`useSettings`, `useMoney` → currency formatter, `useCategories`, `useMenuItems`, `useTables`, `qk`). Types in `@/lib/types`. Status tones/labels/enums in `@/lib/constants`. Role helpers in `@/lib/roles` (`isMgmt`, `can.*`, `MGMT`). Current user: `useAuth((s) => s.user)` from `@/store/auth`. Utils in `@/lib/utils` (`cn`, `formatMoney`, `titleCase`, `toDateInput`, `fromDateInput`, `toDateTimeInput`, `downloadCsv`, `round2`). Hooks in `@/lib/hooks` (`useDebounce`, `useNow`).
- Queries: `useQuery` with array keys starting with the resource name (`["inventory", params]`, `["customers", ...]`, `["reservations", ...]`, `["discounts"]`, `["expenses", ...]`, `["users", ...]`, `["reports", ...]`, `["activity", ...]`) so socket invalidation works. Use `placeholderData: keepPreviousData` for paginated lists. Mutations: `useMutation`, `toast.success/error(getErrorMessage(e))` from `sonner`, then `qc.invalidateQueries`.
- Forms: `useForm({ resolver: zodResolver(schema), defaultValues })` with zod 4 (`z.email()`, `z.coerce.number()` is fine—useForm infers input/output types from the resolver). Reset form when the modal opens with the edited entity.
- Money is always formatted via `const money = useMoney(); money(n)`. Numbers use the `tabular` class.
- Loading → skeletons (`TableSkeleton`, `Skeleton`); empty → `EmptyState` with an action; errors → toast. Destructive actions → `ConfirmDialog`.
- Animations: framer-motion (`motion`, `AnimatePresence`, `layout`), staggered lists (delay index*0.04), cards `<Card hover>`. Easing `[0.22,1,0.36,1]`.
- Responsive: tables scroll horizontally (Table handles it); filters wrap; forms use `grid gap-4 sm:grid-cols-2`.
- Colors: use tokens `bg-surface`, `bg-surface-2`, `bg-bg`, `border-border`, `text-text`, `text-muted`, `text-primary`, `bg-primary-soft`, `bg-brand-gradient`, `shadow-card`, `shadow-glow`, `text-success/danger/warning/info`. Dark mode works automatically via tokens; for raw tailwind colors add `dark:` variants.
- Images: `SmartImage` (needs a sized `relative` parent; it uses `fill`). For tiny avatars `Avatar`.
- No `any` (lint errors). No unused vars. No `<img>` without eslint-disable comment. No TODO/placeholder UI.
- Verify ONLY with `cd web && npx tsc --noEmit` and `npx eslint <your files>`. Do NOT run `npm run build`, `next dev`, or `npm install` (other agents share the folder). Don't edit shared files in `src/components/ui`, `src/lib`, `src/store`, `src/components/admin` — if you truly need a shared helper, put it inside your page folder (e.g. `src/app/admin/<name>/_components/…`).
- Order detail drawer: `import { OrderDrawer } from "@/components/orders/order-drawer"` — `<OrderDrawer orderId={id | null} onClose={() => setId(null)} />` (being implemented in parallel; just use it).
