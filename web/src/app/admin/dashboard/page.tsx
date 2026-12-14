"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  DollarSign,
  ShoppingBag,
  TrendingUp,
  Armchair,
  AlertTriangle,
  CalendarClock,
  ArrowRight,
  MonitorSmartphone,
  Flame,
} from "lucide-react";
import { PageContainer } from "@/components/admin/admin-shell";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  OrderStatusBadge,
  PageHeader,
  PaymentStatusBadge,
  Skeleton,
  StatCard,
  Tabs,
  makeRange,
  rangeToParams,
} from "@/components/ui";
import { OrderDrawer } from "@/components/orders/order-drawer";
import { api } from "@/lib/api";
import { qk, useMoney } from "@/lib/queries";
import { isMgmt } from "@/lib/roles";
import { useAuth } from "@/store/auth";
import { CHART_COLORS, orderTypeLabel, paymentMethodLabel } from "@/lib/constants";
import type { DashboardData, OrderTypeRow, PaymentMethodRow, SalesReport } from "@/lib/types";

type ChartRange = "today" | "7d" | "30d";

export default function DashboardPage() {
  const money = useMoney();
  const user = useAuth((s) => s.user);
  const mgmt = isMgmt(user?.role);

  const [chartRange, setChartRange] = useState<ChartRange>("today");
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  const { data: dash, isLoading } = useQuery({
    queryKey: qk.dashboard,
    queryFn: async () => (await api.get<DashboardData>("/reports/dashboard")).data,
    refetchInterval: 60_000,
  });

  const periodParams = useMemo(() => {
    const preset = chartRange === "today" ? "7d" : chartRange;
    return rangeToParams(makeRange(preset));
  }, [chartRange]);

  const { data: salesSeries } = useQuery({
    queryKey: ["reports", "sales", chartRange],
    queryFn: async () =>
      (await api.get<SalesReport>("/reports/sales", { params: { ...periodParams, groupBy: "day" } })).data,
    enabled: mgmt && chartRange !== "today",
  });

  const thirtyDayParams = useMemo(() => rangeToParams(makeRange("30d")), []);

  const { data: orderTypes = [] } = useQuery({
    queryKey: ["reports", "order-types", "30d"],
    queryFn: async () => (await api.get<OrderTypeRow[]>("/reports/order-types", { params: thirtyDayParams })).data,
    enabled: mgmt,
  });

  const { data: paymentMethods = [] } = useQuery({
    queryKey: ["reports", "payment-methods", "30d"],
    queryFn: async () =>
      (await api.get<PaymentMethodRow[]>("/reports/payment-methods", { params: thirtyDayParams })).data,
    enabled: mgmt,
  });

  const chartData = useMemo(() => {
    if (chartRange === "today") {
      return (dash?.hourlySales ?? []).map((h) => ({
        label: `${String(h.hour).padStart(2, "0")}:00`,
        sales: Number(h.sales),
        orders: h.orders,
      }));
    }
    return (salesSeries?.series ?? []).map((s) => ({
      label: format(new Date(s.date), "dd MMM"),
      sales: Number(s.sales),
      orders: s.orders,
    }));
  }, [chartRange, dash, salesSeries]);

  return (
    <PageContainer>
      <PageHeader
        title={`Welcome back${user?.name ? `, ${user.name.split(" ")[0]}` : ""}`}
        description="Live overview of today's revenue, dining room occupancy, and kitchen activity."
        actions={
          <Link href="/admin/pos">
            <Button>
              <MonitorSmartphone className="h-4 w-4" /> Open POS
            </Button>
          </Link>
        }
      />

      {/* KPI Row */}
      {isLoading || !dash ? (
        <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            index={0}
            label="Today's Sales"
            value={dash.todaySales}
            format={(n) => money(n)}
            icon={DollarSign}
            change={dash.salesChange}
            hint="vs yesterday"
            tone="#F97316"
          />
          <StatCard
            index={1}
            label="Today's Orders"
            value={dash.todayOrders}
            icon={ShoppingBag}
            change={dash.ordersChange}
            hint={`${dash.activeOrders} active now`}
            tone="#3B82F6"
          />
          <StatCard
            index={2}
            label="Avg. Order Value"
            value={dash.avgOrderValue}
            format={(n) => money(n)}
            icon={TrendingUp}
            hint="Paid orders today"
            tone="#10B981"
          />
          <StatCard
            index={3}
            label="Tables Occupied"
            value={dash.occupiedTables}
            format={(n) => `${Math.round(n)} / ${dash.totalTables}`}
            icon={Armchair}
            hint={`${Math.max(dash.totalTables - dash.occupiedTables, 0)} available`}
            tone="#8B5CF6"
          />
        </div>
      )}

      {/* Alerts row: Low stock & Pending reservations */}
      {dash && (dash.lowStockCount > 0 || dash.pendingReservations > 0) && (
        <div className="mb-6 grid gap-4 sm:grid-cols-2">
          <Card className="flex items-center justify-between gap-4 border-amber-500/30 bg-amber-500/[0.06] p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold">{dash.lowStockCount} Low-Stock Items</p>
                <p className="text-xs text-muted">Ingredients at or below minimum threshold</p>
              </div>
            </div>
            <Link href="/admin/inventory">
              <Button size="sm" variant="outline">
                Review <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </Card>

          <Card className="flex items-center justify-between gap-4 border-blue-500/30 bg-blue-500/[0.06] p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-500/15 text-blue-600 dark:text-blue-400">
                <CalendarClock className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold">{dash.pendingReservations} Pending Reservations</p>
                <p className="text-xs text-muted">Upcoming bookings waiting for confirmation</p>
              </div>
            </div>
            <Link href="/admin/reservations">
              <Button size="sm" variant="outline">
                Manage <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </Card>
        </div>
      )}

      {/* Main Chart + Top Items */}
      <div className="mb-6 grid gap-6 xl:grid-cols-12">
        <Card className="xl:col-span-8">
          <CardHeader
            title="Revenue Trend"
            description={chartRange === "today" ? "Hourly sales today" : `Daily sales over the last ${chartRange === "7d" ? "7" : "30"} days`}
            action={
              mgmt ? (
                <Tabs<ChartRange>
                  size="sm"
                  value={chartRange}
                  onChange={setChartRange}
                  items={[
                    { value: "today", label: "Today" },
                    { value: "7d", label: "7 Days" },
                    { value: "30d", label: "30 Days" },
                  ]}
                />
              ) : undefined
            }
          />
          <div className="h-72 px-3 pb-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="dashSalesGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#F97316" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#F97316" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--text-muted)" }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "var(--text-muted)" }} tickLine={false} axisLine={false} width={52} />
                <Tooltip
                  contentStyle={{
                    background: "var(--surface)",
                    border: "1px solid var(--border)",
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                  formatter={(value) => [money(Number(value ?? 0)), "Sales"]}
                />
                <Area
                  type="monotone"
                  dataKey="sales"
                  stroke="#F97316"
                  strokeWidth={2.5}
                  fill="url(#dashSalesGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="xl:col-span-4">
          <CardHeader title="Top Selling Dishes" description="Best performers today" />
          <div className="px-5 pb-5">
            {!dash?.topItems?.length ? (
              <EmptyState icon={Flame} title="No sales yet today" className="py-10" />
            ) : (
              <div className="space-y-3">
                {dash.topItems.map((it, idx) => {
                  const maxRev = dash.topItems[0]?.revenue || 1;
                  const pct = Math.max(8, Math.round((it.revenue / maxRev) * 100));
                  return (
                    <div key={it.menuItemId} className="space-y-1">
                      <div className="flex items-center justify-between text-sm">
                        <span className="truncate font-semibold">
                          <span className="mr-1.5 text-xs text-muted tabular">#{idx + 1}</span>
                          {it.name}
                        </span>
                        <span className="shrink-0 font-bold tabular">{money(it.revenue)}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
                          <div className="h-full rounded-full bg-brand-gradient" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="w-14 text-right text-[11px] text-muted tabular">{it.quantity} sold</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Donut Charts (Mgmt) + Recent Orders */}
      <div className="grid gap-6 xl:grid-cols-12">
        {mgmt && (
          <>
            <Card className="xl:col-span-3">
              <CardHeader title="Order Types" description="Last 30 days" />
              <div className="px-4 pb-5">
                {orderTypes.length === 0 ? (
                  <EmptyState title="No data" className="py-8" />
                ) : (
                  <>
                    <div className="h-44">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={orderTypes}
                            dataKey="amount"
                            nameKey="type"
                            innerRadius={48}
                            outerRadius={72}
                            paddingAngle={3}
                          >
                            {orderTypes.map((entry, idx) => (
                              <Cell key={entry.type} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip
                            contentStyle={{
                              background: "var(--surface)",
                              border: "1px solid var(--border)",
                              borderRadius: 12,
                              fontSize: 12,
                            }}
                            formatter={(v) => money(Number(v ?? 0))}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="mt-2 space-y-1.5 text-xs">
                      {orderTypes.map((ot, idx) => (
                        <div key={ot.type} className="flex items-center justify-between">
                          <span className="flex items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ background: CHART_COLORS[idx % CHART_COLORS.length] }}
                            />
                            <span className="font-medium">{orderTypeLabel[ot.type]}</span>
                          </span>
                          <span className="font-bold tabular">{money(ot.amount)}</span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </Card>

            <Card className="xl:col-span-3">
              <CardHeader title="Payment Methods" description="Last 30 days" />
              <div className="px-4 pb-5">
                {paymentMethods.length === 0 ? (
                  <EmptyState title="No data" className="py-8" />
                ) : (
                  <>
                    <div className="h-44">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={paymentMethods}
                            dataKey="amount"
                            nameKey="method"
                            innerRadius={48}
                            outerRadius={72}
                            paddingAngle={3}
                          >
                            {paymentMethods.map((entry, idx) => (
                              <Cell key={entry.method} fill={CHART_COLORS[(idx + 2) % CHART_COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip
                            contentStyle={{
                              background: "var(--surface)",
                              border: "1px solid var(--border)",
                              borderRadius: 12,
                              fontSize: 12,
                            }}
                            formatter={(v) => money(Number(v ?? 0))}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="mt-2 space-y-1.5 text-xs">
                      {paymentMethods.map((pm, idx) => (
                        <div key={pm.method} className="flex items-center justify-between">
                          <span className="flex items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ background: CHART_COLORS[(idx + 2) % CHART_COLORS.length] }}
                            />
                            <span className="font-medium">{paymentMethodLabel[pm.method]}</span>
                          </span>
                          <span className="font-bold tabular">{money(pm.amount)}</span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </Card>
          </>
        )}

        <Card className={mgmt ? "xl:col-span-6" : "xl:col-span-12"}>
          <CardHeader
            title="Recent Orders"
            description="Click any order to inspect or settle"
            action={
              <Link href="/admin/orders">
                <Button size="sm" variant="ghost">
                  All Orders <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            }
          />
          <div className="divide-y divide-border/70 px-5 pb-3">
            {!dash?.recentOrders?.length ? (
              <EmptyState title="No recent orders" className="py-10" />
            ) : (
              dash.recentOrders.map((order) => (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => setSelectedOrderId(order.id)}
                  className="flex w-full items-center justify-between gap-3 py-3 text-left transition hover:bg-surface-2/40"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold tabular">#{order.orderNumber}</span>
                      <OrderStatusBadge status={order.status} />
                      <PaymentStatusBadge status={order.paymentStatus} />
                    </div>
                    <p className="mt-0.5 truncate text-xs text-muted">
                      {orderTypeLabel[order.type]}
                      {order.table ? ` · ${order.table.name}` : ""}
                      {order.customer ? ` · ${order.customer.name}` : ""} ·{" "}
                      {format(new Date(order.createdAt), "HH:mm")}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-extrabold tabular">{money(order.total)}</p>
                    <Badge tone="slate" className="mt-0.5 text-[10px]">
                      {order.items.length} items
                    </Badge>
                  </div>
                </button>
              ))
            )}
          </div>
        </Card>
      </div>

      <OrderDrawer orderId={selectedOrderId} onClose={() => setSelectedOrderId(null)} />
    </PageContainer>
  );
}
