import { round2 } from "./utils";
import type { DiscountType, OrderType, Settings } from "./types";

export interface TotalsInput {
  subtotal: number;
  type: OrderType;
  discount?: { type: DiscountType; value: number; minOrder?: number } | null;
  settings: Pick<Settings, "taxRate" | "serviceChargeRate">;
}

export interface Totals {
  subtotal: number;
  discountAmount: number;
  serviceCharge: number;
  taxAmount: number;
  total: number;
}

/** Mirrors the server-side calculation from the API contract */
export function calcTotals({ subtotal, type, discount, settings }: TotalsInput): Totals {
  const sub = round2(subtotal);
  let discountAmount = 0;
  if (discount && sub >= (discount.minOrder ?? 0)) {
    discountAmount =
      discount.type === "PERCENT" ? round2((sub * Number(discount.value)) / 100) : round2(Math.min(Number(discount.value), sub));
  }
  const afterDiscount = sub - discountAmount;
  const serviceCharge = type === "DINE_IN" ? round2((afterDiscount * Number(settings.serviceChargeRate || 0)) / 100) : 0;
  const taxAmount = round2(((afterDiscount + serviceCharge) * Number(settings.taxRate || 0)) / 100);
  const total = round2(afterDiscount + serviceCharge + taxAmount);
  return { subtotal: sub, discountAmount, serviceCharge, taxAmount, total };
}
