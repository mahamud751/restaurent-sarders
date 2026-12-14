import { Prisma } from '@prisma/client';

const SENSITIVE_KEYS = ['password', 'pin'] as const;

function isDecimal(value: unknown): value is Prisma.Decimal {
  return (
    value instanceof Prisma.Decimal ||
    (typeof value === 'object' &&
      value !== null &&
      Prisma.Decimal.isDecimal(value as Prisma.Decimal))
  );
}

/**
 * Deeply converts a value into a JSON-friendly structure:
 *  - Prisma Decimal -> number
 *  - BigInt -> number
 *  - Dates are left intact (serialized as ISO strings by JSON.stringify)
 *  - `password` / `pin` keys are stripped; when `pin` is present, `hasPin` is added
 */
export function serialize<T = unknown>(value: T, seen = new WeakMap<object, unknown>()): T {
  if (value === null || value === undefined) return value;
  if (typeof value === 'bigint') return Number(value) as unknown as T;
  if (typeof value !== 'object') return value;
  if (value instanceof Date) return value;
  if (isDecimal(value)) return Number((value as Prisma.Decimal).toString()) as unknown as T;
  if (Buffer.isBuffer(value)) return value;

  const obj = value as unknown as object;
  if (seen.has(obj)) return seen.get(obj) as T;

  if (Array.isArray(value)) {
    const out: unknown[] = [];
    seen.set(obj, out);
    for (const item of value) out.push(serialize(item, seen));
    return out as unknown as T;
  }

  // Only transform plain objects (and Prisma result objects, which are plain).
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) {
    // Class instances (e.g. DTOs) – copy own enumerable props.
    if (typeof (value as { toJSON?: unknown }).toJSON === 'function') return value;
  }

  const out: Record<string, unknown> = {};
  seen.set(obj, out);
  const record = value as unknown as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if ((SENSITIVE_KEYS as readonly string[]).includes(key)) continue;
    out[key] = serialize(record[key], seen);
  }
  if ('pin' in record) out.hasPin = !!record.pin;
  return out as T;
}
