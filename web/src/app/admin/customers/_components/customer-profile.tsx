"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { Mail, MapPin, Pencil, Phone, Star, ReceiptText } from "lucide-react";
import {
  Avatar,
  Badge,
  Button,
  Card,
  Drawer,
  EmptyState,
  OrderStatusBadge,
  PaymentStatusBadge,
  Skeleton,
} from "@/components/ui";
import { OrderDrawer } from "@/components/orders/order-drawer";
import { api } from "@/lib/api";
import { qk, useMoney } from "@/lib/queries";
import type { Tone } from "@/lib/constants";
import type { Customer } from "@/lib/types";

export function tierFor(points: number): { name: string; tone: Tone } {
  if (points >= 1000) return { name: "Platinum", tone: "violet" };
  if (points >= 500) return { name: "Gold", tone: "amber" };
  if (points >= 150) return { name: "Silver", tone: "blue" };
  return { name: "Member", tone: "slate" };
}

export function CustomerProfileDrawer({
  customerId,
  onClose,
  onEdit,
}: {
  customerId: string | null;
  onClose: () => void;
  onEdit: (customer: Customer) => void;
}) {
  const money = useMoney();
  const [orderId, setOrderId] = useState<string | null>(null);

  const { data: customer, isLoading } = useQuery({
    queryKey: qk.customer(customerId ?? ""),
    queryFn: async () => (await api.get<Customer>(`/customers/${customerId}`)).data,
    enabled: !!customerId,
  });

  const tier = tierFor(customer?.loyaltyPoints ?? 0);

  return (
    <>
      <Drawer
        open={!!customerId}
        onClose={onClose}
        title={customer?.name ?? "Customer Profile"}
        description={customer ? `Member since ${format(new Date(customer.createdAt), "MMM yyyy")}` : undefined}
        headerExtra={
          customer && (
            <Button size="sm" variant="outline" onClick={() => onEdit(customer)}>
              <Pencil className="h-4 w-4" /> Edit
            </Button>
          )
        }
      >
        {isLoading || !customer ? (
          <div className="space-y-4">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex items-center gap-4 rounded-2xl border border-border p-4">
              <Avatar name={customer.name} className="h-14 w-14 text-base" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-lg font-extrabold">{customer.name}</p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <Badge tone={tier.tone}>
                    <Star className="h-3 w-3" /> {customer.loyaltyPoints.toLocaleString()} pts · {tier.name}
                  </Badge>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <Card className="p-3.5 text-center">
                <p className="text-xs text-muted">Visits</p>
                <p className="mt-0.5 text-xl font-extrabold tabular">{customer.visits}</p>
              </Card>
              <Card className="p-3.5 text-center">
                <p className="text-xs text-muted">Total Spent</p>
                <p className="mt-0.5 text-xl font-extrabold text-primary tabular">{money(customer.totalSpent)}</p>
              </Card>
              <Card className="p-3.5 text-center">
                <p className="text-xs text-muted">Points</p>
                <p className="mt-0.5 text-xl font-extrabold tabular">{customer.loyaltyPoints}</p>
              </Card>
            </div>

            <div className="space-y-2 rounded-2xl border border-border p-4 text-sm">
              {customer.phone && (
                <p className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-muted" /> {customer.phone}
                </p>
              )}
              {customer.email && (
                <p className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-muted" /> {customer.email}
                </p>
              )}
              {customer.address && (
                <p className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-muted" /> {customer.address}
                </p>
              )}
              {customer.notes && (
                <p className="mt-2 rounded-xl bg-surface-2/60 p-3 text-xs text-muted">{customer.notes}</p>
              )}
            </div>

            <div>
              <h3 className="mb-2.5 text-xs font-bold tracking-wider text-muted uppercase">
                Recent Orders ({customer.orders?.length ?? 0})
              </h3>
              {!customer.orders?.length ? (
                <EmptyState icon={ReceiptText} title="No orders yet" className="py-8" />
              ) : (
                <div className="space-y-2">
                  {customer.orders.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => setOrderId(o.id)}
                      className="flex w-full items-center justify-between rounded-xl border border-border p-3 text-left transition hover:border-primary/40 hover:bg-surface-2/50"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold tabular">#{o.orderNumber}</span>
                          <OrderStatusBadge status={o.status} />
                          <PaymentStatusBadge status={o.paymentStatus} />
                        </div>
                        <p className="mt-0.5 text-xs text-muted">
                          {format(new Date(o.createdAt), "dd MMM yyyy · HH:mm")}
                        </p>
                      </div>
                      <span className="font-extrabold tabular">{money(o.total)}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Drawer>

      <OrderDrawer orderId={orderId} onClose={() => setOrderId(null)} />
    </>
  );
}
