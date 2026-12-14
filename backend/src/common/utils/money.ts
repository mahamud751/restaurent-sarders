import { Prisma } from '@prisma/client';

export type Numeric = number | string | Prisma.Decimal | null | undefined;

/** Convert Decimal/string/number into a JS number (null/undefined -> 0). */
export function num(value: Numeric): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === 'number') return value;
  return Number(value.toString());
}

/** Round to 2 decimal places using half-up rounding (avoids binary float artefacts). */
export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function round1(value: number): number {
  return Math.round((value + Number.EPSILON) * 10) / 10;
}
