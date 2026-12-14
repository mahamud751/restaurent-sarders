# Restaurant POS – API Contract (v1)

Shared contract between `backend/` (NestJS), `web/` (Next.js) and `mobile/` (React Native CLI).
Data model: `backend/prisma/schema.prisma`. **All three projects must follow this file exactly.**

## Basics

| Item | Value |
|---|---|
| Base URL (local) | `http://localhost:4000/api` (Android emulator: `http://10.0.2.2:4000/api`) |
| Swagger UI | `http://localhost:4000/api/docs` (JSON: `/api/docs-json`) |
| Realtime | Socket.IO at `http://localhost:4000` namespace `/realtime` |
| Auth | `Authorization: Bearer <accessToken>` (JWT, 7d expiry) |
| Static uploads | `POST /api/uploads` → served at `http://localhost:4000/uploads/<file>` |
| Content type | JSON. IDs are UUID strings. Dates are ISO-8601 strings. |
| Money/decimal fields | **Returned as JSON numbers** (backend converts Prisma `Decimal` → number globally). |
| `password` | Never returned. `pin` never returned (return `hasPin: boolean` on users instead). |

### Errors
Standard NestJS shape: `{ "statusCode": 400, "message": "text" | ["text", ...], "error": "Bad Request" }`.
401 = not logged in / bad token, 403 = role not allowed.

### Pagination
Endpoints marked **(paginated)** accept `?page=1&limit=20` and return:
```json
{ "data": [...], "meta": { "total": 120, "page": 1, "limit": 20, "totalPages": 6 } }
```
All other list endpoints return a plain array.

### Roles
`ADMIN` > `MANAGER` > `CASHIER` / `WAITER` / `KITCHEN`.
"Staff" below = any authenticated active user. "Mgmt" = ADMIN or MANAGER.

---

## Auth – `/auth`
| Method | Path | Body | Returns | Access |
|---|---|---|---|---|
| POST | `/auth/login` | `{ email, password }` | `{ accessToken, user }` | public |
| POST | `/auth/pin-login` | `{ pin }` | `{ accessToken, user }` | public |
| GET | `/auth/me` | – | `user` | Staff |
| PATCH | `/auth/profile` | `{ name?, phone?, avatar? }` | `user` | Staff |
| POST | `/auth/change-password` | `{ currentPassword, newPassword }` | `{ success: true }` | Staff |

`user` = `{ id, name, email, role, phone, avatar, isActive, hasPin, lastLoginAt, createdAt }`

## Users (staff) – `/users`  (Mgmt; only ADMIN may create/modify ADMIN users)
| Method | Path | Notes |
|---|---|---|
| GET | `/users?search=&role=` | array of `user` |
| GET | `/users/:id` | `user` + `stats: { ordersCount, salesTotal }` |
| POST | `/users` | `{ name, email, password, role, pin?, phone?, avatar?, isActive? }` |
| PATCH | `/users/:id` | any of the above (password optional) |
| DELETE | `/users/:id` | soft-delete → `isActive=false`. Cannot delete yourself. |

## Categories – `/categories`
| Method | Path | Access |
|---|---|---|
| GET | `/categories?includeInactive=true` | public. Each includes `_count: { items }` |
| GET | `/categories/:id` | public |
| POST | `/categories` `{ name, icon?, color?, image?, sortOrder?, isActive? }` | Mgmt |
| PATCH | `/categories/:id` | Mgmt |
| DELETE | `/categories/:id` (409 if it has items) | Mgmt |

## Menu items – `/menu-items`
| Method | Path | Access |
|---|---|---|
| GET | `/menu-items?categoryId=&search=&available=true&featured=true` | public. Each includes `category {id,name,color,icon}` and `addons[]` |
| GET | `/menu-items/:id` | public |
| POST | `/menu-items` | Mgmt |
| PATCH | `/menu-items/:id` | Mgmt |
| PATCH | `/menu-items/:id/availability` `{ isAvailable }` | Mgmt, KITCHEN |
| DELETE | `/menu-items/:id` | Mgmt |

Create/update body: `{ name, description?, price, cost?, image?, sku?, categoryId, isAvailable?, isFeatured?, isVeg?, isSpicy?, preparationTime?, addons?: [{ name, price }] }`
(on update, if `addons` is sent it **replaces** all addons).

## Tables – `/tables`
| Method | Path | Access |
|---|---|---|
| GET | `/tables?area=&status=` | Staff. Each includes `activeOrder` (latest non-completed/non-cancelled order summary `{id, orderNumber, total, status, createdAt, itemsCount}` or `null`) |
| GET | `/tables/areas` | Staff → `string[]` |
| POST | `/tables` `{ name, capacity, area?, posX?, posY?, isActive? }` | Mgmt |
| PATCH | `/tables/:id` | Mgmt |
| PATCH | `/tables/:id/status` `{ status }` | Staff |
| DELETE | `/tables/:id` | Mgmt |

## Customers – `/customers`
| Method | Path | Access |
|---|---|---|
| GET | `/customers?search=` **(paginated)** | Staff |
| GET | `/customers/:id` | Staff, includes last 20 `orders` |
| POST | `/customers` `{ name, phone?, email?, address?, notes? }` | Staff |
| PATCH | `/customers/:id` (also `loyaltyPoints`) | Staff (loyaltyPoints: Mgmt) |
| DELETE | `/customers/:id` | Mgmt |

## Orders – `/orders`
| Method | Path | Access |
|---|---|---|
| GET | `/orders?status=&type=&paymentStatus=&tableId=&from=&to=&search=` **(paginated)** | Staff. `status` may be comma-separated, e.g. `PENDING,PREPARING`. `search` matches orderNumber/customer name |
| GET | `/orders/active` | Staff → array of orders with status in PENDING,PREPARING,READY,SERVED |
| GET | `/orders/kitchen` | Staff → array of orders with status PENDING,PREPARING,READY (oldest first) incl. items |
| GET | `/orders/:id` | Staff |
| POST | `/orders` | Staff (not KITCHEN) |
| PATCH | `/orders/:id` | Staff – `{ notes?, guests?, customerId?, tableId?, discountCode? | null }` recalculates totals |
| POST | `/orders/:id/items` | Staff – `{ items: [OrderItemInput] }` appends items, recalculates |
| PATCH | `/orders/:id/items/:itemId` | Staff – `{ quantity?, notes?, status? }` |
| DELETE | `/orders/:id/items/:itemId` | Staff – removes item, recalculates |
| PATCH | `/orders/:id/status` | Staff – `{ status }` |
| POST | `/orders/:id/payments` | CASHIER, Mgmt, WAITER – `{ amount, method, tendered?, reference? }` |
| POST | `/orders/:id/cancel` | Mgmt, CASHIER – `{ reason? }` |
| POST | `/orders/:id/refund` | Mgmt – marks `paymentStatus=REFUNDED` |

**OrderItemInput** = `{ menuItemId, quantity, notes?, addonIds?: string[] }`

**POST /orders body**
```json
{
  "type": "DINE_IN",
  "tableId": "uuid | null",
  "customerId": "uuid | null",
  "guests": 2,
  "notes": "string?",
  "deliveryAddress": "string?",
  "discountCode": "WELCOME10?",
  "items": [{ "menuItemId": "uuid", "quantity": 2, "notes": "no onion", "addonIds": ["uuid"] }],
  "payment": { "amount": 25.5, "method": "CASH", "tendered": 30 }
}
```
`payment` is optional (pay-now flow for takeaway/quick sale).

**Server-side calculation (single source of truth):**
- item unit price = menuItem.price + sum(selected addon prices); item total = unit × qty (cancelled items excluded)
- `subtotal` = sum(item totals)
- `discountAmount` = PERCENT → subtotal × value/100; FIXED → min(value, subtotal). Only if active, not expired and subtotal ≥ minOrder (else 400 on create/update).
- `serviceCharge` = (subtotal − discount) × settings.serviceChargeRate/100 (DINE_IN only)
- `taxAmount` = (subtotal − discount + serviceCharge) × settings.taxRate/100
- `total` = subtotal − discount + serviceCharge + tax. All rounded to 2 decimals.

**Side effects:**
- Creating a DINE_IN order with `tableId` → table `OCCUPIED`.
- Payment: `paidAmount += amount`; `change = max(tendered − amount, 0)`; paymentStatus = PAID when paidAmount ≥ total else PARTIAL. 400 if order cancelled or already paid.
- Status `COMPLETED` sets `completedAt`; when an order is COMPLETED or CANCELLED and the table has no other active orders → table `CLEANING`.
- When an order becomes PAID: customer `visits += 1`, `totalSpent += total`, `loyaltyPoints += floor(total × loyaltyRate)`.
- Setting order status to PREPARING/READY/SERVED also sets all non-cancelled items to the same status (when status is an item status).
- Every mutation writes an `ActivityLog` row and emits a realtime event.

**Order response shape**
```json
{
  "id": "uuid", "orderNumber": 1024, "type": "DINE_IN", "status": "PENDING", "paymentStatus": "UNPAID",
  "guests": 2, "subtotal": 20, "discountAmount": 0, "serviceCharge": 0, "taxAmount": 1, "total": 21, "paidAmount": 0,
  "notes": null, "deliveryAddress": null, "createdAt": "...", "updatedAt": "...", "completedAt": null,
  "table": { "id": "...", "name": "T1" } | null,
  "customer": { "id": "...", "name": "...", "phone": "..." } | null,
  "user": { "id": "...", "name": "...", "role": "CASHIER" },
  "discount": { "id": "...", "code": "...", "type": "PERCENT", "value": 10 } | null,
  "items": [{ "id": "...", "menuItemId": "...", "name": "Burger", "price": 10, "quantity": 2, "addons": [{"id":"..","name":"Cheese","price":1}], "notes": null, "status": "PENDING", "total": 20, "createdAt": "..." }],
  "payments": [{ "id": "...", "amount": 21, "tendered": 25, "change": 4, "method": "CASH", "reference": null, "createdAt": "...", "receivedBy": { "id": "...", "name": "..." } }]
}
```

## Reservations – `/reservations`
| Method | Path | Access |
|---|---|---|
| GET | `/reservations?date=YYYY-MM-DD&status=` | Staff, ordered by dateTime, includes `table` |
| POST | `/reservations/public` `{ customerName, phone, email?, partySize, dateTime, notes? }` | **public** (website booking form) – status PENDING |
| POST | `/reservations` `{ ...above, tableId?, status? }` | Staff |
| PATCH | `/reservations/:id` | Staff |
| PATCH | `/reservations/:id/status` `{ status }` | Staff (SEATED → table OCCUPIED; CONFIRMED with table and within 2h → RESERVED is optional) |
| DELETE | `/reservations/:id` | Mgmt |

## Inventory – `/inventory`  (Mgmt; GET also KITCHEN)
| Method | Path | Notes |
|---|---|---|
| GET | `/inventory?search=&lowStock=true` | array, each with computed `isLowStock` |
| GET | `/inventory/:id` | includes last 50 `movements` (with `user {id,name}`) |
| POST | `/inventory` | `{ name, unit, quantity?, minQuantity?, costPerUnit?, supplier? }` |
| PATCH | `/inventory/:id` | |
| DELETE | `/inventory/:id` | |
| POST | `/inventory/:id/movements` | `{ type: IN|OUT|ADJUSTMENT|WASTE, quantity, note? }` – IN adds, OUT/WASTE subtract, ADJUSTMENT sets absolute quantity. Returns updated item. |

## Discounts – `/discounts`
| Method | Path | Access |
|---|---|---|
| GET | `/discounts` | Mgmt |
| GET | `/discounts/validate/:code?subtotal=50` | Staff → `{ valid, discount?, discountAmount, message? }` |
| POST/PATCH/DELETE | `/discounts`, `/discounts/:id` | Mgmt – `{ name, code, type, value, minOrder?, isActive?, expiresAt? }` |

## Expenses – `/expenses`  (Mgmt)
| Method | Path |
|---|---|
| GET | `/expenses?from=&to=&category=` **(paginated)** |
| GET | `/expenses/categories` → `string[]` |
| POST / PATCH / DELETE | `/expenses`, `/expenses/:id` – `{ title, category, amount, date?, note? }` |

## Reports – `/reports`  (Mgmt; `dashboard` also CASHIER)
All accept `?from=ISO&to=ISO` (default: today 00:00 → now). Only PAID/non-cancelled orders count as sales.
| Path | Returns |
|---|---|
| `/reports/dashboard` | `{ todaySales, todayOrders, avgOrderValue, activeOrders, occupiedTables, totalTables, lowStockCount, pendingReservations, salesChange (percent vs yesterday), ordersChange, recentOrders: Order[5], topItems: [{ menuItemId, name, quantity, revenue }][5], hourlySales: [{ hour: 0..23, sales, orders }] }` |
| `/reports/sales?groupBy=day|week|month` | `{ summary: { grossSales, netSales, tax, discounts, serviceCharge, orders, avgOrderValue, expenses, profit }, series: [{ date: "YYYY-MM-DD", sales, orders }] }` |
| `/reports/top-items?limit=10` | `[{ menuItemId, name, category, quantity, revenue }]` |
| `/reports/categories` | `[{ categoryId, name, color, quantity, revenue }]` |
| `/reports/payment-methods` | `[{ method, count, amount }]` |
| `/reports/staff` | `[{ userId, name, role, orders, sales }]` |
| `/reports/order-types` | `[{ type, count, amount }]` |

## Settings – `/settings`
| Method | Path | Access |
|---|---|---|
| GET | `/settings` | **public** (restaurant info, currency, tax for client display) |
| PATCH | `/settings` | ADMIN |

## Activity logs – `/activity-logs`  (ADMIN)
`GET /activity-logs?userId=&entity=&action=&from=&to=` **(paginated)**, includes `user {id,name,role}`, newest first.

## Uploads – `/uploads`  (Mgmt)
`POST /uploads` multipart field `file` (images ≤ 5MB) → `{ url: "http://localhost:4000/uploads/abc.jpg", filename }`.

## Health
`GET /health` → `{ status: "ok", db: "up", time }` (public).

---

## Realtime (Socket.IO, namespace `/realtime`)
Client connects with `auth: { token }`. Server → client events (payload = full Order unless noted):
| Event | When |
|---|---|
| `order:created` | new order |
| `order:updated` | any order change (items, status, payment) |
| `order:status` | `{ id, orderNumber, status }` |
| `table:updated` | table object |
| `reservation:created` | reservation object |
| `inventory:low` | inventory item fell below min |

Clients should invalidate/refetch the relevant queries on these events (kitchen display, POS, tables, dashboard).

---

## Seed data (`npm run seed` in backend)
| Role | Email | Password | PIN |
|---|---|---|---|
| ADMIN | admin@pos.com | admin123 | 1234 |
| MANAGER | manager@pos.com | manager123 | 5678 |
| CASHIER | cashier@pos.com | cashier123 | 1111 |
| WAITER | waiter@pos.com | waiter123 | 2222 |
| KITCHEN | kitchen@pos.com | kitchen123 | 3333 |

Plus: settings, ~8 categories (with emoji + color), ~40 menu items with Unsplash image URLs and addons, 16 tables across "Main Hall", "Terrace", "VIP", ~30 customers, ~15 inventory items, 3 discounts (`WELCOME10` 10%, `FLAT5` $5 fixed, `VIP20` 20%), sample expenses, a few reservations, and ~300 historical orders spread over the last 60 days (paid, varied types/methods/staff) so reports & charts look populated.
