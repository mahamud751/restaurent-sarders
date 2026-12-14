# Design System – "Ember & Oak" POS

Shared by web (Next.js) and mobile (React Native). Modern, clean, airy, lots of whitespace, soft shadows, smooth motion.

## Colors
| Token | Light | Dark (web) |
|---|---|---|
| primary | `#F97316` (orange-500) | `#FB923C` |
| primary-600 (hover/pressed) | `#EA580C` | `#F97316` |
| primary-soft (tinted bg) | `#FFF7ED` | `rgba(249,115,22,0.12)` |
| gradient (CTAs, hero, active) | `linear-gradient(135deg, #F97316 0%, #F59E0B 100%)` | same |
| background | `#F8FAFC` | `#0B1120` |
| surface (cards) | `#FFFFFF` | `#111827` |
| surface-2 | `#F1F5F9` | `#1F2937` |
| border | `#E2E8F0` | `#1F2937` |
| text | `#0F172A` | `#F1F5F9` |
| text-muted | `#64748B` | `#94A3B8` |
| sidebar | `#0F172A` (dark navy in both modes) | |
| success | `#10B981` | |
| warning | `#F59E0B` | |
| danger | `#EF4444` | |
| info | `#3B82F6` | |

### Status colors
- Order: PENDING amber, PREPARING blue, READY emerald, SERVED violet `#8B5CF6`, COMPLETED slate, CANCELLED red.
- Table: AVAILABLE emerald, OCCUPIED orange, RESERVED blue, CLEANING amber.
- Payment: UNPAID red, PARTIAL amber, PAID emerald, REFUNDED slate.

## Typography
- Font: **Plus Jakarta Sans** (web via `next/font/google`; mobile: system font is fine, weights 400/500/600/700/800).
- Scale: 12 / 14 / 16 / 18 / 22 / 28 / 36 / 48. Headings weight 700–800, tight letter-spacing (-0.02em).
- Numbers/prices: tabular figures, weight 700.

## Shape & elevation
- Radius: 10 (inputs, small buttons), 16 (cards), 24 (sheets/modals), full (pills, avatars).
- Shadow (card): `0 1px 2px rgba(15,23,42,.04), 0 8px 24px rgba(15,23,42,.06)`.
- Shadow (floating/primary button): `0 10px 30px -10px rgba(249,115,22,.6)`.

## Motion
- Durations: 150ms (hover/press), 250ms (enter), 400ms (page/hero). Easing: `cubic-bezier(.22,1,.36,1)`; springs (stiffness ~300, damping ~25) for cart/sheets.
- Page enter: fade + 8px rise. Lists: staggered children (40ms).
- Buttons: scale 0.97 on press. Cards: lift -2px + stronger shadow on hover.
- Cart: items slide-in from right, layout animation on remove, total "count-up" animation.
- KPI numbers count up on dashboard. Charts animate on mount.
- Kitchen tickets: new ticket pops in with a subtle pulse; elapsed-time chip turns amber at 10 min and red at 20 min.
- Respect reduced-motion preferences.

## Iconography
- Web: `lucide-react`. Mobile: `lucide-react-native` (+ `react-native-svg`). Category icons are emojis from the API.

## Currency
Always format using `settings.currencySymbol` from `GET /api/settings`, 2 decimals.
