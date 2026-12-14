"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  Printer,
  CreditCard,
  XCircle,
  RotateCcw,
  CheckCircle2,
  ChefHat,
  Utensils,
  Clock,
  ExternalLink,
  User as UserIcon,
  MapPin,
  Armchair,
} from "lucide-react";
import { toast } from "sonner";
import {
  Badge,
  Button,
  ConfirmDialog,
  Drawer,
  Input,
  OrderStatusBadge,
  PaymentStatusBadge,
  Skeleton,
} from "@/components/ui";
import { PaymentModal, type PaymentInput } from "@/components/orders/payment-modal";
import { ReceiptModal } from "@/components/orders/receipt";
import { api, getErrorMessage } from "@/lib/api";
import { qk, useMoney } from "@/lib/queries";
import { can } from "@/lib/roles";
import { useAuth } from "@/store/auth";
import { orderTypeLabel, paymentMethodLabel } from "@/lib/constants";
import { cn, round2, titleCase } from "@/lib/utils";
import type { Order, OrderItemStatus, OrderStatus } from "@/lib/types";

export interface OrderDrawerProps {
  orderId: string | null;
  onClose: () => void;
}

const STEPS: OrderStatus[] = ["PENDING", "PREPARING", "READY", "SERVED", "COMPLETED"];

const NEXT_ORDER_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  PENDING: "PREPARING",
  PREPARING: "READY",
  READY: "SERVED",
  SERVED: "COMPLETED",
};

const NEXT_ITEM_STATUS: Partial<Record<OrderItemStatus, OrderItemStatus>> = {
  PENDING: "PREPARING",
  PREPARING: "READY",
  READY: "SERVED",
};

export function OrderDrawer({ orderId, onClose }: OrderDrawerProps) {
  const money = useMoney();
  const user = useAuth((s) => s.user);
  const qc = useQueryClient();

  const [payOpen, setPayOpen] = useState(false);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [refundOpen, setRefundOpen] = useState(false);

  const { data: order, isLoading } = useQuery({
    queryKey: qk.order(orderId ?? ""),
    queryFn: async () => (await api.get<Order>(`/orders/${orderId}`)).data,
    enabled: !!orderId,
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["orders"] });
    qc.invalidateQueries({ queryKey: ["tables"] });
    qc.invalidateQueries({ queryKey: ["reports"] });
  };

  const updateOrderStatus = useMutation({
    mutationFn: async (status: OrderStatus) => (await api.patch<Order>(`/orders/${orderId}/status`, { status })).data,
    onSuccess: (updated) => {
      toast.success(`Order #${updated.orderNumber} marked ${titleCase(updated.status)}`);
      invalidate();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const updateItemStatus = useMutation({
    mutationFn: async ({ itemId, status }: { itemId: string; status: OrderItemStatus }) =>
      (await api.patch<Order>(`/orders/${orderId}/items/${itemId}`, { status })).data,
    onSuccess: () => {
      toast.success("Item status updated");
      invalidate();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const cancelOrder = useMutation({
    mutationFn: async () =>
      (await api.post<Order>(`/orders/${orderId}/cancel`, { reason: cancelReason.trim() || undefined })).data,
    onSuccess: () => {
      toast.success("Order cancelled");
      setCancelOpen(false);
      setCancelReason("");
      invalidate();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const refundOrder = useMutation({
    mutationFn: async () => (await api.post<Order>(`/orders/${orderId}/refund`)).data,
    onSuccess: () => {
      toast.success("Order marked refunded");
      setRefundOpen(false);
      invalidate();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const handlePayments = async (payments: PaymentInput[]) => {
    if (!orderId) return;
    try {
      for (const p of payments) {
        await api.post(`/orders/${orderId}/payments`, p);
      }
      toast.success("Payment recorded");
      setPayOpen(false);
      invalidate();
    } catch (e) {
      toast.error(getErrorMessage(e, "Payment failed"));
    }
  };

  const balanceDue = order ? round2(Math.max(order.total - order.paidAmount, 0)) : 0;
  const isCancelled = order?.status === "CANCELLED";
  const isCompleted = order?.status === "COMPLETED";
  const canPay =
    order &&
    !isCancelled &&
    order.paymentStatus !== "PAID" &&
    order.paymentStatus !== "REFUNDED" &&
    balanceDue > 0.009 &&
    can.takePayment(user?.role);
  const canCancel = order && !isCancelled && !isCompleted && can.cancelOrder(user?.role);
  const canRefund = order && (order.paymentStatus === "PAID" || order.paymentStatus === "PARTIAL") && can.refund(user?.role);
  const nextStatus = order ? NEXT_ORDER_STATUS[order.status] : undefined;
  const activeStepIdx = order ? STEPS.indexOf(order.status) : -1;

  return (
    <>
      <Drawer
        open={!!orderId}
        onClose={onClose}
        width="sm:max-w-2xl"
        title={order ? `Order #${order.orderNumber}` : "Order Details"}
        description={
          order ? (
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <OrderStatusBadge status={order.status} />
              <PaymentStatusBadge status={order.paymentStatus} />
              <Badge tone="slate">{orderTypeLabel[order.type]}</Badge>
              <span className="text-xs text-muted">{format(new Date(order.createdAt), "dd MMM yyyy, HH:mm")}</span>
            </div>
          ) : undefined
        }
        headerExtra={
          order && (
            <Button variant="outline" size="sm" onClick={() => setReceiptOpen(true)}>
              <Printer className="h-4 w-4" /> Receipt
            </Button>
          )
        }
        footer={
          order && (
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {canCancel && (
                  <Button variant="outline" size="sm" className="text-danger hover:bg-red-500/10" onClick={() => setCancelOpen(true)}>
                    <XCircle className="h-4 w-4" /> Cancel
                  </Button>
                )}
                {canRefund && (
                  <Button variant="outline" size="sm" onClick={() => setRefundOpen(true)}>
                    <RotateCcw className="h-4 w-4" /> Refund
                  </Button>
                )}
                {!isCancelled && !isCompleted && can.createOrder(user?.role) && (
                  <Link href={`/admin/pos?orderId=${order.id}`} onClick={onClose}>
                    <Button variant="secondary" size="sm">
                      <ExternalLink className="h-4 w-4" /> Open in POS
                    </Button>
                  </Link>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {nextStatus && !isCancelled && (
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={updateOrderStatus.isPending}
                    onClick={() => updateOrderStatus.mutate(nextStatus)}
                  >
                    <CheckCircle2 className="h-4 w-4" /> Mark {titleCase(nextStatus)}
                  </Button>
                )}
                {canPay && (
                  <Button size="sm" onClick={() => setPayOpen(true)}>
                    <CreditCard className="h-4 w-4" /> Take Payment ({money(balanceDue)})
                  </Button>
                )}
              </div>
            </div>
          )
        }
      >
        {isLoading || !order ? (
          <div className="space-y-4">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-28 w-full" />
          </div>
        ) : (
          <div className="space-y-6">
            {/* Timeline */}
            {!isCancelled && (
              <div className="rounded-2xl border border-border bg-surface-2/40 p-4">
                <div className="grid grid-cols-5 gap-1">
                  {STEPS.map((st, idx) => {
                    const reached = activeStepIdx >= idx;
                    return (
                      <button
                        key={st}
                        type="button"
                        disabled={updateOrderStatus.isPending}
                        onClick={() => st !== order.status && updateOrderStatus.mutate(st)}
                        className="group flex flex-col items-center gap-1.5 text-center"
                      >
                        <span
                          className={cn(
                            "flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition-all",
                            reached
                              ? "bg-brand-gradient text-white shadow-glow"
                              : "border border-border bg-surface text-muted group-hover:border-primary/50",
                          )}
                        >
                          {idx + 1}
                        </span>
                        <span className={cn("text-[11px] font-semibold", reached ? "text-text" : "text-muted")}>
                          {titleCase(st)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Metadata */}
            <div className="grid gap-3 rounded-2xl border border-border p-4 text-sm sm:grid-cols-2">
              {order.table && (
                <div className="flex items-center gap-2.5">
                  <Armchair className="h-4 w-4 text-primary" />
                  <div>
                    <p className="text-xs text-muted">Table</p>
                    <p className="font-semibold">
                      {order.table.name} · {order.guests} guests
                    </p>
                  </div>
                </div>
              )}
              {order.customer && (
                <div className="flex items-center gap-2.5">
                  <UserIcon className="h-4 w-4 text-primary" />
                  <div>
                    <p className="text-xs text-muted">Customer</p>
                    <p className="font-semibold">
                      {order.customer.name}
                      {order.customer.phone ? ` · ${order.customer.phone}` : ""}
                    </p>
                  </div>
                </div>
              )}
              {order.user && (
                <div className="flex items-center gap-2.5">
                  <ChefHat className="h-4 w-4 text-primary" />
                  <div>
                    <p className="text-xs text-muted">Staff</p>
                    <p className="font-semibold">{order.user.name}</p>
                  </div>
                </div>
              )}
              <div className="flex items-center gap-2.5">
                <Clock className="h-4 w-4 text-primary" />
                <div>
                  <p className="text-xs text-muted">Created</p>
                  <p className="font-semibold">{format(new Date(order.createdAt), "dd MMM yyyy · HH:mm")}</p>
                </div>
              </div>
              {order.deliveryAddress && (
                <div className="flex items-center gap-2.5 sm:col-span-2">
                  <MapPin className="h-4 w-4 text-primary" />
                  <div>
                    <p className="text-xs text-muted">Delivery Address</p>
                    <p className="font-semibold">{order.deliveryAddress}</p>
                  </div>
                </div>
              )}
              {order.notes && (
                <div className="rounded-xl bg-amber-500/10 px-3 py-2 text-xs text-amber-800 sm:col-span-2 dark:text-amber-300">
                  <span className="font-bold">Notes:</span> {order.notes}
                </div>
              )}
            </div>

            {/* Items */}
            <div>
              <h3 className="mb-2.5 flex items-center gap-2 text-xs font-bold tracking-wider text-muted uppercase">
                <Utensils className="h-3.5 w-3.5" /> Items ({order.items.length})
              </h3>
              <div className="divide-y divide-border/70 overflow-hidden rounded-2xl border border-border">
                {order.items.map((item) => {
                  const nextItem = NEXT_ITEM_STATUS[item.status];
                  return (
                    <div
                      key={item.id}
                      className={cn(
                        "flex items-start justify-between gap-3 p-3.5",
                        item.status === "CANCELLED" && "opacity-50 line-through",
                      )}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold tabular">{item.quantity}×</span>
                          <span className="font-semibold">{item.name}</span>
                          <OrderStatusBadge status={item.status} />
                        </div>
                        {item.addons && item.addons.length > 0 && (
                          <p className="mt-1 text-xs text-muted">
                            + {item.addons.map((a) => `${a.name} (${money(a.price)})`).join(", ")}
                          </p>
                        )}
                        {item.notes && <p className="mt-1 text-xs text-amber-600 italic dark:text-amber-400">“{item.notes}”</p>}
                      </div>
                      <div className="flex flex-col items-end gap-1.5">
                        <span className="font-bold tabular">{money(item.total)}</span>
                        {!isCancelled && !isCompleted && nextItem && (
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={() => updateItemStatus.mutate({ itemId: item.id, status: nextItem })}
                          >
                            → {titleCase(nextItem)}
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Totals */}
            <div className="space-y-2 rounded-2xl border border-border bg-surface-2/40 p-4 text-sm">
              <div className="flex justify-between">
                <span className="text-muted">Subtotal</span>
                <span className="font-semibold tabular">{money(order.subtotal)}</span>
              </div>
              {order.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                  <span>Discount {order.discount ? `(${order.discount.code})` : ""}</span>
                  <span className="font-semibold tabular">-{money(order.discountAmount)}</span>
                </div>
              )}
              {order.serviceCharge > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted">Service Charge</span>
                  <span className="font-semibold tabular">{money(order.serviceCharge)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-muted">Tax</span>
                <span className="font-semibold tabular">{money(order.taxAmount)}</span>
              </div>
              <div className="flex justify-between border-t border-border pt-2 text-base font-extrabold">
                <span>Total</span>
                <span className="tabular">{money(order.total)}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-muted">Paid</span>
                <span className="font-semibold text-emerald-600 tabular dark:text-emerald-400">{money(order.paidAmount)}</span>
              </div>
              {balanceDue > 0.009 && !isCancelled && order.paymentStatus !== "REFUNDED" && (
                <div className="flex justify-between text-xs font-bold text-primary">
                  <span>Balance Due</span>
                  <span className="tabular">{money(balanceDue)}</span>
                </div>
              )}
            </div>

            {/* Payments */}
            {order.payments.length > 0 && (
              <div>
                <h3 className="mb-2 text-xs font-bold tracking-wider text-muted uppercase">
                  Payments ({order.payments.length})
                </h3>
                <div className="space-y-2">
                  {order.payments.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm"
                    >
                      <div>
                        <p className="font-semibold">
                          {paymentMethodLabel[p.method]}
                          {p.reference ? <span className="ml-2 text-xs font-normal text-muted">Ref: {p.reference}</span> : null}
                        </p>
                        <p className="text-xs text-muted">
                          {format(new Date(p.createdAt), "dd MMM · HH:mm")}
                          {p.receivedBy ? ` · ${p.receivedBy.name}` : ""}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold tabular">{money(p.amount)}</p>
                        {p.change > 0 && <p className="text-xs text-muted">Change {money(p.change)}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Drawer>

      {order && (
        <>
          <PaymentModal
            open={payOpen}
            onClose={() => setPayOpen(false)}
            amountDue={balanceDue}
            total={order.total}
            alreadyPaid={order.paidAmount}
            title={`Payment · Order #${order.orderNumber}`}
            onSubmit={handlePayments}
          />
          <ReceiptModal order={order} open={receiptOpen} onClose={() => setReceiptOpen(false)} />
          <ConfirmDialog
            open={cancelOpen}
            onClose={() => setCancelOpen(false)}
            onConfirm={() => cancelOrder.mutate()}
            loading={cancelOrder.isPending}
            title={`Cancel Order #${order.orderNumber}?`}
            description="This will cancel the order and release its table if no other active orders remain."
            confirmLabel="Cancel Order"
          >
            <Input
              placeholder="Cancellation reason (optional)"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
            />
          </ConfirmDialog>
          <ConfirmDialog
            open={refundOpen}
            onClose={() => setRefundOpen(false)}
            onConfirm={() => refundOrder.mutate()}
            loading={refundOrder.isPending}
            title={`Refund Order #${order.orderNumber}?`}
            description={`Mark ${money(order.paidAmount)} as refunded for this order?`}
            confirmLabel="Mark Refunded"
          />
        </>
      )}
    </>
  );
}
