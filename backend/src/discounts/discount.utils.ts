import { Discount, DiscountType } from '@prisma/client';
import { num, round2 } from '../common/utils/money';

export interface DiscountEvaluation {
  valid: boolean;
  discountAmount: number;
  message?: string;
}

type DiscountLike = Pick<Discount, 'type' | 'value' | 'minOrder' | 'isActive' | 'expiresAt'>;

/** Pure discount evaluation shared by orders, validation endpoint and seed. */
export function evaluateDiscount(discount: DiscountLike, subtotal: number, now = new Date()): DiscountEvaluation {
  if (!discount.isActive) return { valid: false, discountAmount: 0, message: 'Discount is not active' };
  if (discount.expiresAt && discount.expiresAt < now) {
    return { valid: false, discountAmount: 0, message: 'Discount has expired' };
  }
  const minOrder = num(discount.minOrder);
  if (subtotal < minOrder) {
    return { valid: false, discountAmount: 0, message: `Minimum order of ${minOrder.toFixed(2)} required` };
  }
  return { valid: true, discountAmount: computeDiscountAmount(discount.type, num(discount.value), subtotal) };
}

export function computeDiscountAmount(type: DiscountType, value: number, subtotal: number): number {
  if (type === DiscountType.PERCENT) return round2(Math.min(subtotal, (subtotal * value) / 100));
  return round2(Math.min(value, subtotal));
}
