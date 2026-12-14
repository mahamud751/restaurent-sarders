import type { HTMLAttributes, ReactNode } from "react";
import { cn, titleCase } from "@/lib/utils";
import {
  toneClasses,
  orderStatusTone,
  paymentStatusTone,
  tableStatusTone,
  reservationStatusTone,
  roleTone,
  type Tone,
} from "@/lib/constants";
import type { OrderItemStatus, OrderStatus, PaymentStatus, ReservationStatus, Role, TableStatus } from "@/lib/types";

export function Badge({
  tone = "slate",
  className,
  children,
  dot,
  ...props
}: HTMLAttributes<HTMLSpanElement> & { tone?: Tone; dot?: boolean; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ring-1 ring-inset",
        toneClasses[tone],
        className,
      )}
      {...props}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />}
      {children}
    </span>
  );
}

export const OrderStatusBadge = ({ status, className }: { status: OrderStatus | OrderItemStatus; className?: string }) => (
  <Badge tone={orderStatusTone[status]} dot className={className}>
    {titleCase(status)}
  </Badge>
);
export const PaymentStatusBadge = ({ status }: { status: PaymentStatus }) => <Badge tone={paymentStatusTone[status]}>{titleCase(status)}</Badge>;
export const TableStatusBadge = ({ status }: { status: TableStatus }) => (
  <Badge tone={tableStatusTone[status]} dot>
    {titleCase(status)}
  </Badge>
);
export const ReservationStatusBadge = ({ status }: { status: ReservationStatus }) => (
  <Badge tone={reservationStatusTone[status]} dot>
    {titleCase(status)}
  </Badge>
);
export const RoleBadge = ({ role }: { role: Role }) => <Badge tone={roleTone[role]}>{titleCase(role)}</Badge>;
