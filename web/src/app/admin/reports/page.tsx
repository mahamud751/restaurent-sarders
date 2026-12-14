"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  Download,
  DollarSign,
  TrendingUp,
  ShoppingBag,
  Wallet,
  Receipt,
  Percent,
} from "lucide-react";
import { PageContainer } from "@/components/admin/admin-shell";
import {
  Button,
  Card,
  CardHeader,
  DateRangePicker,
  EmptyState,
  PageHeader,
  RoleBadge,
  Skeleton,
  StatCard,
  Table,
  Tabs,
  Td,
  Th,
  THead,
  Tr,
  makeRange,
  rangeToParams,
  type DateRangeValue,
} from "@/components/ui";
import { api } from "@/lib/api";
import { useMoney } from "@/lib/queries";
import { CHART_COLORS, orderTypeLabel, paymentMethodLabel } from "@/lib/constants";
import { downloadCsv } from "@/lib/utils";
import type {
  CategoryRow,
  OrderTypeRow,
  PaymentMethodRow,
  SalesReport,
  StaffRow,
  TopItemRow,
} from "@/lib/types";

type GroupBy = "day" | "week" | "month";

export default function ReportsPage() {
  const money = useMoney();
  const [range, setRange] = useState<DateRangeValue>(() => makeRange("30d"));
  const [groupBy, setGroupBy] = useState<GroupBy>("day");

  const params = useMemo(() => rangeToParams(range), [range]);

  const { data: sales, isLoading: salesLoading } = useQuery({
    queryKey: ["reports", "sales", params, groupBy],
    queryFn: async () => (await api.get<SalesReport>("/reports/sales", { params: { ...params, groupBy } })).data,
  });

  const { data: topItems = [] } = useQuery({
    queryKey: ["reports", "top-items", params],
    queryFn: async () => (await api.get<TopItemRow[]>("/reports/top-items", { params: { ...params, limit: 10 } })).data,
  });

  const { data: categories = [] } = useQuery({
    queryKey: ["reports", "categories", params],
    queryFn: async () => (await api.get<CategoryRow[]>("/reports/categories", { params })).data,
  });

  const { data: paymentMethods = [] } = useQuery({
    queryKey: ["reports", "payment-methods", params],
    queryFn: async () => (await api.get<PaymentMethodRow[]>("/reports/payment-methods", { params })).data,
  });

  const { data: staff = [] } = useQuery({
    queryKey: ["reports", "staff", params],
    queryFn: async () => (await api.get<StaffRow[]>("/reports/staff", { params })).data,
  });

  const { data: orderTypes = [] } = useQuery({
    queryKey: ["reports", "order-types", params],
    queryFn: async () => (await api.get<OrderTypeRow[]>("/reports/order-types", { params })).data,
  });

  const exportCsv = () => {
    const rows: (string | number | null | undefined)[][] = [
      ["Sales Report", `${range.from} to ${range.to}`],
      [],
      ["Metric", "Value"],
      ["Gross Sales", sales?.summary.grossSales ?? 0],
      ["Net Sales", sales?.summary.netSales ?? 0],
      ["Tax", sales?.summary.tax ?? 0],
      ["Discounts", sales?.summary.discounts ?? 0],
      ["Service Charge", sales?.summary.serviceCharge ?? 0],
      ["Orders", sales?.summary.orders ?? 0],
      ["Avg Order Value", sales?.summary.avgOrderValue ?? 0],
      ["Expenses", sales?.summary.expenses ?? 0],
      ["Profit", sales?.summary.profit ?? 0],
      [],
      ["Date", "Sales", "Orders"],
      ...(sales?.series ?? []).map((s) => [s.date, s.sales, s.orders]),
      [],
      ["Top Item", "Category", "Quantity", "Revenue"],
      ...topItems.map((it) => [it.name, it.category, it.quantity, it.revenue]),
    ];
    downloadCsv(`sales-report-${range.from}-to-${range.to}.csv`, rows);
  };

  const sum = sales?.summary;

  return (
    <PageContainer>
      <PageHeader
        title="Reports & Analytics"
        description="Analyze revenue, profit margins, top dishes, categories, and team performance."
        actions={
          <>
            <DateRangePicker value={range} onChange={setRange} />
            <Button variant="outline" onClick={exportCsv} disabled={!sales}>
              <Download className="h-4 w-4" /> Export CSV
            </Button>
          </>
        }
      />

      {/* Summary KPIs */}
      {salesLoading || !sum ? (
        <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <StatCard index={0} label="Gross Sales" value={sum.grossSales} format={(n) => money(n)} icon={DollarSign} tone="#F97316" />
          <StatCard index={1} label="Net Sales" value={sum.netSales} format={(n) => money(n)} icon={Receipt} tone="#3B82F6" />
          <StatCard index={2} label="Orders" value={sum.orders} icon={ShoppingBag} hint={`Avg ${money(sum.avgOrderValue)}`} tone="#8B5CF6" />
          <StatCard index={3} label="Discounts" value={sum.discounts} format={(n) => money(n)} icon={Percent} tone="#F59E0B" />
          <StatCard index={4} label="Expenses" value={sum.expenses} format={(n) => money(n)} icon={Wallet} tone="#EF4444" />
          <StatCard index={5} label="Est. Profit" value={sum.profit} format={(n) => money(n)} icon={TrendingUp} tone="#10B981" />
        </div>
      )}

      {/* Sales Series Chart */}
      <Card className="mb-6">
        <CardHeader
          title="Sales Over Time"
          description="Paid, non-cancelled orders in selected period"
          action={
            <Tabs<GroupBy>
              size="sm"
              value={groupBy}
              onChange={setGroupBy}
              items={[
                { value: "day", label: "Daily" },
                { value: "week", label: "Weekly" },
                { value: "month", label: "Monthly" },
              ]}
            />
          }
        />
        <div className="h-72 px-3 pb-4">
          {!sales?.series?.length ? (
            <EmptyState title="No sales data in this period" className="py-16" />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={sales.series.map((s) => ({
                  ...s,
                  label: format(new Date(s.date), groupBy === "month" ? "MMM yyyy" : "dd MMM"),
                }))}
                margin={{ top: 10, right: 16, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="reportSalesGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#F97316" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#F97316" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--text-muted)" }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "var(--text-muted)" }} tickLine={false} axisLine={false} width={56} />
                <Tooltip
                  contentStyle={{
                    background: "var(--surface)",
                    border: "1px solid var(--border)",
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                  formatter={(v) => [money(Number(v ?? 0)), "Sales"]}
                />
                <Area type="monotone" dataKey="sales" stroke="#F97316" strokeWidth={2.5} fill="url(#reportSalesGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </Card>

      {/* Category Revenue + Payment Methods + Order Types */}
      <div className="mb-6 grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader title="Revenue by Category" description="Total sales per menu category" />
          <div className="h-64 px-3 pb-4">
            {categories.length === 0 ? (
              <EmptyState title="No category data" className="py-12" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categories} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "var(--text-muted)" }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "var(--text-muted)" }} tickLine={false} axisLine={false} width={52} />
                  <Tooltip
                    contentStyle={{
                      background: "var(--surface)",
                      border: "1px solid var(--border)",
                      borderRadius: 12,
                      fontSize: 12,
                    }}
                    formatter={(v) => [money(Number(v ?? 0)), "Revenue"]}
                  />
                  <Bar dataKey="revenue" radius={[8, 8, 0, 0]}>
                    {categories.map((c, idx) => (
                      <Cell key={c.categoryId} fill={c.color || CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader title="Payment Methods" />
          <div className="px-4 pb-5">
            {paymentMethods.length === 0 ? (
              <EmptyState title="No payments" className="py-10" />
            ) : (
              <>
                <div className="h-44">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={paymentMethods} dataKey="amount" nameKey="method" innerRadius={44} outerRadius={68} paddingAngle={3}>
                        {paymentMethods.map((m, idx) => (
                          <Cell key={m.method} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v) => money(Number(v ?? 0))} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-1.5 text-xs">
                  {paymentMethods.map((m, idx) => (
                    <div key={m.method} className="flex items-center justify-between">
                      <span className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: CHART_COLORS[idx % CHART_COLORS.length] }} />
                        {paymentMethodLabel[m.method]} ({m.count})
                      </span>
                      <span className="font-bold tabular">{money(m.amount)}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader title="Order Types" />
          <div className="px-4 pb-5">
            {orderTypes.length === 0 ? (
              <EmptyState title="No orders" className="py-10" />
            ) : (
              <>
                <div className="h-44">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={orderTypes} dataKey="amount" nameKey="type" innerRadius={44} outerRadius={68} paddingAngle={3}>
                        {orderTypes.map((t, idx) => (
                          <Cell key={t.type} fill={CHART_COLORS[(idx + 3) % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v) => money(Number(v ?? 0))} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-1.5 text-xs">
                  {orderTypes.map((t, idx) => (
                    <div key={t.type} className="flex items-center justify-between">
                      <span className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: CHART_COLORS[(idx + 3) % CHART_COLORS.length] }} />
                        {orderTypeLabel[t.type]} ({t.count})
                      </span>
                      <span className="font-bold tabular">{money(t.amount)}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </Card>
      </div>

      {/* Top Items & Staff Performance Tables */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="overflow-hidden">
          <CardHeader title="Top 10 Menu Items" description="Ranked by revenue" />
          {topItems.length === 0 ? (
            <EmptyState title="No items sold" className="py-10" />
          ) : (
            <Table>
              <THead>
                <tr>
                  <Th>Dish</Th>
                  <Th>Category</Th>
                  <Th className="text-right">Qty</Th>
                  <Th className="text-right">Revenue</Th>
                </tr>
              </THead>
              <tbody>
                {topItems.map((it, idx) => (
                  <Tr key={it.menuItemId} index={idx}>
                    <Td className="font-semibold">{it.name}</Td>
                    <Td className="text-muted">{it.category}</Td>
                    <Td className="text-right tabular">{it.quantity}</Td>
                    <Td className="text-right font-bold tabular">{money(it.revenue)}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>

        <Card className="overflow-hidden">
          <CardHeader title="Staff Performance" description="Orders handled & total sales" />
          {staff.length === 0 ? (
            <EmptyState title="No staff sales" className="py-10" />
          ) : (
            <Table>
              <THead>
                <tr>
                  <Th>Staff</Th>
                  <Th>Role</Th>
                  <Th className="text-right">Orders</Th>
                  <Th className="text-right">Sales</Th>
                </tr>
              </THead>
              <tbody>
                {staff.map((st, idx) => (
                  <Tr key={st.userId} index={idx}>
                    <Td className="font-semibold">{st.name}</Td>
                    <Td>
                      <RoleBadge role={st.role} />
                    </Td>
                    <Td className="text-right tabular">{st.orders}</Td>
                    <Td className="text-right font-bold tabular">{money(st.sales)}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
      </div>
    </PageContainer>
  );
}
