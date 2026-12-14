import { DiscountType, OrderType } from '@prisma/client';
import { computeDiscountAmount } from '../discounts/discount.utils';
import { round2 } from '../common/utils/money';

export interface CalcItem {
  /** unit price incl. addons */
  price: number;
  quantity: number;
  cancelled?: boolean;
}

export interface CalcInput {
  items: CalcItem[];
  type: OrderType;
  taxRate: number; // percent
  serviceChargeRate: number; // percent
  discount?: { type: DiscountType; value: number } | null;
}

export interface CalcResult {
  subtotal: number;
  discountAmount: number;
  serviceCharge: number;
  taxAmount: number;
  total: number;
}

/**
 * Single source of truth for order totals (see API contract):
 *  subtotal = Σ unit × qty (non-cancelled)
 *  discount = PERCENT → subtotal × v/100 ; FIXED → min(v, subtotal)
 *  service  = (subtotal − discount) × serviceRate/100   (DINE_IN only)
 *  tax      = (subtotal − discount + service) × taxRate/100
 *  total    = subtotal − discount + service + tax
 */
export function calculateTotals(input: CalcInput): CalcResult {
  const subtotal = round2(
    input.items.filter((i) => !i.cancelled).reduce((sum, i) => sum + round2(i.price * i.quantity), 0),
  );
  const discountAmount = input.discount
    ? computeDiscountAmount(input.discount.type, input.discount.value, subtotal)
    : 0;
  const afterDiscount = round2(subtotal - discountAmount);
  const serviceCharge =
    input.type === OrderType.DINE_IN ? round2((afterDiscount * input.serviceChargeRate) / 100) : 0;
  const taxAmount = round2(((afterDiscount + serviceCharge) * input.taxRate) / 100);
  const total = round2(afterDiscount + serviceCharge + taxAmount);
  return { subtotal, discountAmount, serviceCharge, taxAmount, total };
}
