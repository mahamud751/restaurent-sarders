import type { Discount, OrderType, Settings } from '../types';

let currencySymbol = '$';
export function setCurrencySymbol(sym: string | undefined | null) {
  if (sym) {
    currencySymbol = sym;
  }
}

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export function money(n: number | string | null | undefined): string {
  const v = Number(n ?? 0);
  const fixed = Math.abs(v)
    .toFixed(2)
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${v < 0 ? '-' : ''}${currencySymbol}${fixed}`;
}

export function compactMoney(n: number): string {
  if (Math.abs(n) >= 1_000_000) {
    return `${currencySymbol}${(n / 1_000_000).toFixed(1)}M`;
  }
  if (Math.abs(n) >= 1000) {
    return `${currencySymbol}${(n / 1000).toFixed(1)}k`;
  }
  return `${currencySymbol}${Math.round(n)}`;
}

const pad = (n: number) => String(n).padStart(2, '0');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatTime(iso: string | Date): string {
  const d = new Date(iso);
  let h = d.getHours();
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${pad(d.getMinutes())} ${ampm}`;
}

export function formatDate(iso: string | Date): string {
  const d = new Date(iso);
  return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

export function formatDateTime(iso: string | Date): string {
  return `${formatDate(iso)} · ${formatTime(iso)}`;
}

/** YYYY-MM-DD in local time */
export function ymd(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** "YYYY-MM-DD HH:mm" in local time (for editable text inputs) */
export function ymdhm(d: Date): string {
  return `${ymd(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Parse "YYYY-MM-DD" or "YYYY-MM-DD HH:mm" (local) → Date or null */
export function parseLocalDateTime(s: string): Date | null {
  const m = s.trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2}))?$/);
  if (!m) {
    return null;
  }
  const d = new Date(
    Number(m[1]),
    Number(m[2]) - 1,
    Number(m[3]),
    m[4] ? Number(m[4]) : 0,
    m[5] ? Number(m[5]) : 0,
  );
  return Number.isNaN(d.getTime()) ? null : d;
}

export function timeAgo(iso: string): string {
  const s = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) {
    return 'just now';
  }
  const m = Math.floor(s / 60);
  if (m < 60) {
    return `${m}m ago`;
  }
  const h = Math.floor(m / 60);
  if (h < 24) {
    return `${h}h ago`;
  }
  return `${Math.floor(h / 24)}d ago`;
}

export function elapsed(iso: string, now = Date.now()): { label: string; minutes: number } {
  const s = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 1000));
  const minutes = Math.floor(s / 60);
  const h = Math.floor(minutes / 60);
  const label = h > 0 ? `${h}h ${minutes % 60}m` : `${minutes}:${pad(s % 60)}`;
  return { label, minutes };
}

export const titleCase = (s: string) =>
  s
    .toLowerCase()
    .split('_')
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

export const initials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(p => p[0]!.toUpperCase())
    .join('');

export interface Totals {
  subtotal: number;
  discountAmount: number;
  serviceCharge: number;
  taxAmount: number;
  total: number;
}

/** Mirrors the server-side order calculation (API_CONTRACT.md). */
export function calcTotals(
  subtotalRaw: number,
  type: OrderType,
  settings?: Pick<Settings, 'taxRate' | 'serviceChargeRate'> | null,
  discount?: Pick<Discount, 'type' | 'value' | 'minOrder'> | null,
): Totals {
  const subtotal = round2(subtotalRaw);
  let discountAmount = 0;
  if (discount && subtotal >= Number(discount.minOrder ?? 0)) {
    discountAmount =
      discount.type === 'PERCENT'
        ? (subtotal * Number(discount.value)) / 100
        : Math.min(Number(discount.value), subtotal);
  }
  discountAmount = round2(discountAmount);
  const base = subtotal - discountAmount;
  const serviceCharge =
    type === 'DINE_IN' ? round2((base * Number(settings?.serviceChargeRate ?? 0)) / 100) : 0;
  const taxAmount = round2(((base + serviceCharge) * Number(settings?.taxRate ?? 0)) / 100);
  const total = round2(base + serviceCharge + taxAmount);
  return { subtotal, discountAmount, serviceCharge, taxAmount, total };
}

export function apiError(e: unknown, fallback = 'Something went wrong'): string {
  const err = e as {
    response?: { data?: { message?: string | string[] } };
    message?: string;
  };
  const msg = err?.response?.data?.message;
  if (Array.isArray(msg)) {
    return msg.join('\n');
  }
  if (typeof msg === 'string') {
    return msg;
  }
  if (err?.message === 'Network Error') {
    return 'Cannot reach server. Check the Server URL.';
  }
  return err?.message || fallback;
}
