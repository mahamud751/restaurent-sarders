# Sarder's Kitchen — Restaurant POS Mobile App

React Native CLI (Android & iOS) mobile application for the **Sarder's Kitchen** Restaurant POS system.

## Features

- **Authentication**: Fast 4-digit PIN pad and email/password login, persistent session, configurable server URL with live health check.
- **Role-Aware Navigation**:
  - **KITCHEN**: Kitchen Display (KDS), Profile
  - **WAITER**: POS, Tables, Orders, Kitchen, Profile
  - **CASHIER**: POS, Tables, Orders, Kitchen, Dashboard, More (Customers, Reservations, Profile)
  - **MANAGER / ADMIN**: POS, Tables, Orders, Kitchen, Dashboard, More (Menu, Staff, Customers, Reservations, Inventory, Discounts, Expenses, Reports, Settings, Profile)
- **POS**: Category chips, live search, addons & item notes, cart with live subtotal/discount/service charge/tax calculation, dine-in table & customer picker, send-to-kitchen or pay-now.
- **Tables**: Floor grid grouped by area, status color indicators, tap to open active order / start dine-in order / change status, plus table CRUD for Management.
- **Kitchen Display (KDS)**: Real-time tickets via Socket.IO (`/realtime`), live elapsed timers (amber at 10m, red at 20m), per-item and per-order status bumps.
- **Orders, Payments & Receipts**: Infinite-scroll order list with status filters, order detail with item & status management, cash/card/mobile split or full payment with change calculator, printable/shareable receipt.
- **Dashboard & Reports**: Animated count-up KPIs, hourly sales bar chart, sales trend area chart, payment method donut chart, top-selling items, and staff performance.
- **Full Management Suite**: Menu & Categories CRUD + availability toggles, Staff CRUD with role & PIN, Customers with loyalty & order history, Reservations with date filter & table assignment, Inventory with low-stock alerts & stock movement history, Discounts, Expenses, and Restaurant Settings.

## Prerequisites

- Node.js `>= 22.11.0`
- Backend API running on port `4000` (see `../backend/README.md`)
- For Android: Android Studio, JDK 17, Android SDK & emulator/device
- For iOS (macOS): Xcode & CocoaPods

## Setup

```bash
cd mobile
npm install
```

### iOS Pods (macOS only)

```bash
cd ios
bundle install
bundle exec pod install
cd ..
```

## Running the App

Start Metro bundler:

```bash
npm start
```

### Android

```bash
npm run android
```

Build a debug APK directly:

```bash
cd android && ./gradlew assembleDebug
```

### iOS

```bash
npm run ios
```

## Server URL Configuration

Default API URLs:
- **Android Emulator**: `http://10.0.2.2:4000/api`
- **iOS Simulator**: `http://localhost:4000/api`

For a **physical device** on the same Wi-Fi network, tap **Server URL** on the Login screen (or open **Profile → Server Connection**) and enter your machine's LAN IP, e.g.:

```text
http://192.168.1.20:4000/api
```

Both Android (`android:usesCleartextTraffic="true"`) and iOS (`NSAllowsLocalNetworking`) are configured to allow local HTTP connections during development.

## Seeded Login Credentials

After running `npm run seed` in `backend/`:

| Role    | Email             | Password   | PIN  |
| ------- | ----------------- | ---------- | ---- |
| ADMIN   | `admin@pos.com`   | `admin123` | `1234` |
| MANAGER | `manager@pos.com` | `manager123` | `5678` |
| CASHIER | `cashier@pos.com` | `cashier123` | `1111` |
| WAITER  | `waiter@pos.com`  | `waiter123` | `2222` |
| KITCHEN | `kitchen@pos.com` | `kitchen123` | `3333` |

## Verification Commands

```bash
npx tsc --noEmit
npx eslint src App.tsx
```
