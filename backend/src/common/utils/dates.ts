import { BadRequestException } from '@nestjs/common';

export const SERVER_TIMEZONE = process.env.TZ || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

export function startOfDay(date = new Date()): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function endOfDay(date = new Date()): Date {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

export function parseDate(value: string | undefined, field: string): Date | undefined {
  if (!value) return undefined;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw new BadRequestException(`${field} must be a valid ISO date`);
  return d;
}

/**
 * Parses an optional ISO date range. If a bare date (YYYY-MM-DD) is passed as `to`
 * it is treated as the end of that day.
 */
export function resolveRange(from?: string, to?: string, defaults?: { from: Date; to: Date }) {
  let f = parseDate(from, 'from');
  let t = parseDate(to, 'to');
  if (from && /^\d{4}-\d{2}-\d{2}$/.test(from) && f) f = startOfDay(new Date(`${from}T00:00:00`));
  if (to && /^\d{4}-\d{2}-\d{2}$/.test(to) && t) t = endOfDay(new Date(`${to}T00:00:00`));
  if (!f) f = defaults?.from;
  if (!t) t = defaults?.to;
  if (f && t && f > t) throw new BadRequestException('`from` must be before `to`');
  return { from: f, to: t };
}

/** Parses YYYY-MM-DD in server-local time and returns [start, end] of that day. */
export function dayRange(date: string): { from: Date; to: Date } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new BadRequestException('date must be YYYY-MM-DD');
  const d = new Date(`${date}T00:00:00`);
  if (Number.isNaN(d.getTime())) throw new BadRequestException('date must be YYYY-MM-DD');
  return { from: startOfDay(d), to: endOfDay(d) };
}
