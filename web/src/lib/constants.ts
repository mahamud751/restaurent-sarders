import type {
  OrderStatus,
  OrderType,
  PaymentMethod,
  PaymentStatus,
  ReservationStatus,
  Role,
  TableStatus,
  OrderItemStatus,
  StockMovementType,
} from "./types";

export type Tone = "amber" | "blue" | "emerald" | "violet" | "slate" | "red" | "orange" | "primary";

export const toneClasses: Record<Tone, string> = {
  amber: "bg-amber-500/12 text-amber-700 dark:text-amber-300 ring-amber-500/25",
  blue: "bg-blue-500/12 text-blue-700 dark:text-blue-300 ring-blue-500/25",
  emerald: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 ring-emerald-500/25",
  violet: "bg-violet-500/12 text-violet-700 dark:text-violet-300 ring-violet-500/25",
  slate: "bg-slate-500/12 text-slate-700 dark:text-slate-300 ring-slate-500/25",
  red: "bg-red-500/12 text-red-700 dark:text-red-300 ring-red-500/25",
  orange: "bg-orange-500/12 text-orange-700 dark:text-orange-300 ring-orange-500/25",
  primary: "bg-primary-soft text-primary ring-primary/25",
};

export const toneHex: Record<Tone, string> = {
  amber: "#F59E0B",
  blue: "#3B82F6",
  emerald: "#10B981",
  violet: "#8B5CF6",
  slate: "#64748B",
  red: "#EF4444",
  orange: "#F97316",
  primary: "#F97316",
};

export const orderStatusTone: Record<OrderStatus | OrderItemStatus, Tone> = {
  PENDING: "amber",
  PREPARING: "blue",
  READY: "emerald",
  SERVED: "violet",
  COMPLETED: "slate",
  CANCELLED: "red",
};

export const tableStatusTone: Record<TableStatus, Tone> = {
  AVAILABLE: "emerald",
  OCCUPIED: "orange",
  RESERVED: "blue",
  CLEANING: "amber",
};

export const paymentStatusTone: Record<PaymentStatus, Tone> = {
  UNPAID: "red",
  PARTIAL: "amber",
  PAID: "emerald",
  REFUNDED: "slate",
};

export const reservationStatusTone: Record<ReservationStatus, Tone> = {
  PENDING: "amber",
  CONFIRMED: "blue",
  SEATED: "orange",
  COMPLETED: "emerald",
  CANCELLED: "red",
  NO_SHOW: "slate",
};

export const roleTone: Record<Role, Tone> = {
  ADMIN: "red",
  MANAGER: "violet",
  CASHIER: "emerald",
  WAITER: "blue",
  KITCHEN: "amber",
};

export const movementTone: Record<StockMovementType, Tone> = {
  IN: "emerald",
  OUT: "blue",
  ADJUSTMENT: "violet",
  WASTE: "red",
};

export const ORDER_STATUSES: OrderStatus[] = ["PENDING", "PREPARING", "READY", "SERVED", "COMPLETED", "CANCELLED"];
export const ORDER_TYPES: OrderType[] = ["DINE_IN", "TAKEAWAY", "DELIVERY"];
export const PAYMENT_STATUSES: PaymentStatus[] = ["UNPAID", "PARTIAL", "PAID", "REFUNDED"];
export const PAYMENT_METHODS: PaymentMethod[] = ["CASH", "CARD", "MOBILE"];
export const TABLE_STATUSES: TableStatus[] = ["AVAILABLE", "OCCUPIED", "RESERVED", "CLEANING"];
export const RESERVATION_STATUSES: ReservationStatus[] = ["PENDING", "CONFIRMED", "SEATED", "COMPLETED", "CANCELLED", "NO_SHOW"];
export const ROLES: Role[] = ["ADMIN", "MANAGER", "CASHIER", "WAITER", "KITCHEN"];
export const ITEM_STATUSES: OrderItemStatus[] = ["PENDING", "PREPARING", "READY", "SERVED", "CANCELLED"];

export const orderTypeLabel: Record<OrderType, string> = {
  DINE_IN: "Dine-in",
  TAKEAWAY: "Takeaway",
  DELIVERY: "Delivery",
};

export const paymentMethodLabel: Record<PaymentMethod, string> = {
  CASH: "Cash",
  CARD: "Card",
  MOBILE: "Mobile",
};

export const CHART_COLORS = ["#F97316", "#3B82F6", "#10B981", "#8B5CF6", "#F59E0B", "#EF4444", "#06B6D4", "#EC4899"];
