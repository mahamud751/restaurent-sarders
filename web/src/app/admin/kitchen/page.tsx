"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChefHat,
  Clock,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  CheckCircle2,
  Flame,
  Bell,
  Wifi,
  WifiOff,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { PageContainer } from "@/components/admin/admin-shell";
import { Badge, Button, Card, EmptyState, OrderStatusBadge, PageHeader, Skeleton } from "@/components/ui";
import { api, getErrorMessage } from "@/lib/api";
import { qk } from "@/lib/queries";
import { useNow } from "@/lib/hooks";
import { useRealtimeEvent, useSocketConnected } from "@/lib/socket";
import { useUi } from "@/store/ui";
import { orderTypeLabel } from "@/lib/constants";
import { cn, titleCase } from "@/lib/utils";
import type { Order, OrderItemStatus, OrderStatus } from "@/lib/types";

function playChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1174.66, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch {
    /* audio blocked */
  }
}

function formatElapsed(createdAt: string, now: number) {
  if (!now) return { label: "0m", mins: 0 };
  const diffSec = Math.max(0, Math.floor((now - new Date(createdAt).getTime()) / 1000));
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return {
    label: mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins}m ${String(secs).padStart(2, "0")}s`,
    mins,
  };
}

const COLUMNS: { status: OrderStatus; title: string; next: OrderStatus; nextLabel: string; accent: string }[] = [
  { status: "PENDING", title: "Pending", next: "PREPARING", nextLabel: "Start Cooking", accent: "border-t-amber-500" },
  { status: "PREPARING", title: "Preparing", next: "READY", nextLabel: "Mark Ready", accent: "border-t-blue-500" },
  { status: "READY", title: "Ready to Serve", next: "SERVED", nextLabel: "Bump Served", accent: "border-t-emerald-500" },
];

const NEXT_ITEM: Partial<Record<OrderItemStatus, OrderItemStatus>> = {
  PENDING: "PREPARING",
  PREPARING: "READY",
  READY: "SERVED",
};

export default function KitchenPage() {
  const qc = useQueryClient();
  const now = useNow(1000);
  const connected = useSocketConnected();
  const soundOn = useUi((s) => s.kitchenSound);
  const setSoundOn = useUi((s) => s.setKitchenSound);
  const [fullscreen, setFullscreen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const { data: orders = [], isLoading, refetch, isFetching } = useQuery({
    queryKey: qk.kitchen,
    queryFn: async () => (await api.get<Order[]>("/orders/kitchen")).data,
    refetchInterval: connected ? 30_000 : 8_000,
  });

  useRealtimeEvent(
    useCallback(
      (event: string) => {
        if (event === "order:created" && soundOn) {
          playChime();
          toast.info("New kitchen ticket received");
        }
      },
      [soundOn],
    ),
  );

  useEffect(() => {
    const onFs = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await (rootRef.current ?? document.documentElement).requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      /* fullscreen unsupported */
    }
  };

  const bumpOrder = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: OrderStatus }) =>
      (await api.patch<Order>(`/orders/${id}/status`, { status })).data,
    onSuccess: (o) => {
      toast.success(`Order #${o.orderNumber} → ${titleCase(o.status)}`);
      qc.invalidateQueries({ queryKey: ["orders"] });
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const bumpItem = useMutation({
    mutationFn: async ({ orderId, itemId, status }: { orderId: string; itemId: string; status: OrderItemStatus }) =>
      (await api.patch<Order>(`/orders/${orderId}/items/${itemId}`, { status })).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["orders"] });
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const grouped = useMemo(() => {
    const map: Record<string, Order[]> = { PENDING: [], PREPARING: [], READY: [] };
    for (const o of orders) {
      if (map[o.status]) map[o.status].push(o);
    }
    return map;
  }, [orders]);

  return (
    <div ref={rootRef} className={cn("min-h-full bg-bg", fullscreen && "overflow-y-auto")}>
      <PageContainer>
        <PageHeader
          title="Kitchen Display"
          description="Live order tickets with elapsed time alerts and instant station bump."
          actions={
            <>
              <Badge tone={connected ? "emerald" : "amber"} dot>
                {connected ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
                {connected ? "Live" : "Polling"}
              </Badge>
              <Button variant="outline" size="sm" onClick={() => refetch()} loading={isFetching}>
                <RefreshCw className="h-4 w-4" /> Refresh
              </Button>
              <Button
                variant={soundOn ? "soft" : "outline"}
                size="sm"
                onClick={() => {
                  const next = !soundOn;
                  setSoundOn(next);
                  if (next) playChime();
                }}
              >
                {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                {soundOn ? "Sound On" : "Muted"}
              </Button>
              <Button variant="outline" size="sm" onClick={toggleFullscreen}>
                {fullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                {fullscreen ? "Exit" : "Fullscreen"}
              </Button>
            </>
          }
        />

        {isLoading ? (
          <div className="grid gap-5 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="space-y-4">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-56 w-full rounded-2xl" />
                <Skeleton className="h-56 w-full rounded-2xl" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid gap-5 lg:grid-cols-3">
            {COLUMNS.map((col) => {
              const list = grouped[col.status] ?? [];
              return (
                <div key={col.status} className="flex flex-col gap-3">
                  <div className="flex items-center justify-between rounded-2xl border border-border bg-surface px-4 py-3 shadow-card">
                    <div className="flex items-center gap-2">
                      <OrderStatusBadge status={col.status} />
                      <span className="text-sm font-bold">{col.title}</span>
                    </div>
                    <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-surface-2 px-2 text-xs font-extrabold tabular">
                      {list.length}
                    </span>
                  </div>

                  {list.length === 0 ? (
                    <Card className="border-dashed">
                      <EmptyState
                        icon={col.status === "PENDING" ? Bell : col.status === "PREPARING" ? Flame : ChefHat}
                        title={`No ${col.title.toLowerCase()} tickets`}
                        description="New tickets will appear here automatically."
                        className="py-10"
                      />
                    </Card>
                  ) : (
                    <AnimatePresence mode="popLayout">
                      {list.map((order) => {
                        const { label, mins } = formatElapsed(order.createdAt, now);
                        const timerTone = mins >= 20 ? "red" : mins >= 10 ? "amber" : "slate";
                        const activeItems = order.items.filter((i) => i.status !== "CANCELLED");

                        return (
                          <motion.div
                            key={order.id}
                            layout
                            initial={{ opacity: 0, scale: 0.96, y: 10 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.94 }}
                            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                          >
                            <Card className={cn("overflow-hidden border-t-4", col.accent)}>
                              <div className="flex items-start justify-between gap-2 border-b border-border/70 px-4 py-3">
                                <div>
                                  <div className="flex items-center gap-2">
                                    <span className="text-lg font-extrabold tabular">#{order.orderNumber}</span>
                                    <Badge tone="slate">{orderTypeLabel[order.type]}</Badge>
                                    {order.table && <Badge tone="primary">{order.table.name}</Badge>}
                                  </div>
                                  {order.customer && (
                                    <p className="mt-0.5 text-xs text-muted">{order.customer.name}</p>
                                  )}
                                </div>
                                <Badge tone={timerTone} className={cn(mins >= 20 && "animate-pulse")}>
                                  <Clock className="h-3 w-3" /> {label}
                                </Badge>
                              </div>

                              <div className="divide-y divide-border/60 px-4">
                                {activeItems.map((item) => {
                                  const nextItem = NEXT_ITEM[item.status];
                                  return (
                                    <div key={item.id} className="flex items-start justify-between gap-2 py-2.5">
                                      <div className="min-w-0 flex-1">
                                        <p className="text-sm font-bold">
                                          <span className="mr-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded bg-primary-soft px-1 text-xs font-extrabold text-primary tabular">
                                            {item.quantity}
                                          </span>
                                          {item.name}
                                        </p>
                                        {item.addons && item.addons.length > 0 && (
                                          <p className="mt-0.5 pl-6 text-xs text-muted">
                                            + {item.addons.map((a) => a.name).join(", ")}
                                          </p>
                                        )}
                                        {item.notes && (
                                          <p className="mt-0.5 pl-6 text-xs font-medium text-amber-600 dark:text-amber-400">
                                            Note: {item.notes}
                                          </p>
                                        )}
                                      </div>
                                      {nextItem && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            bumpItem.mutate({ orderId: order.id, itemId: item.id, status: nextItem })
                                          }
                                          className="shrink-0 rounded-lg border border-border bg-surface-2 px-2 py-1 text-[11px] font-semibold transition hover:border-primary hover:text-primary"
                                        >
                                          {titleCase(item.status)} →
                                        </button>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>

                              {order.notes && (
                                <div className="mx-4 mb-3 rounded-xl bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-800 dark:text-amber-300">
                                  Order Note: {order.notes}
                                </div>
                              )}

                              <div className="border-t border-border/70 bg-surface-2/40 p-3">
                                <Button
                                  className="w-full"
                                  size="sm"
                                  variant={col.status === "READY" ? "success" : "primary"}
                                  loading={bumpOrder.isPending && bumpOrder.variables?.id === order.id}
                                  onClick={() => bumpOrder.mutate({ id: order.id, status: col.next })}
                                >
                                  <CheckCircle2 className="h-4 w-4" /> {col.nextLabel}
                                </Button>
                              </div>
                            </Card>
                          </motion.div>
                        );
                      })}
                    </AnimatePresence>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </PageContainer>
    </div>
  );
}
