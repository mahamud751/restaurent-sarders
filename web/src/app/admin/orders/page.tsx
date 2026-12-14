"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { format } from "date-fns";
import { Search, Plus, ReceiptText, RotateCcw } from "lucide-react";
import { PageContainer } from "@/components/admin/admin-shell";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  OrderStatusBadge,
  PageHeader,
  Pagination,
  PaymentStatusBadge,
  Select,
  Table,
  TableSkeleton,
  Td,
  Th,
  THead,
  Tr,
} from "@/components/ui";
import { OrderDrawer } from "@/components/orders/order-drawer";
import { api, cleanParams } from "@/lib/api";
import { useMoney } from "@/lib/queries";
import { useDebounce } from "@/lib/hooks";
import { ORDER_STATUSES, ORDER_TYPES, PAYMENT_STATUSES, orderTypeLabel } from "@/lib/constants";
import { fromDateInput, titleCase } from "@/lib/utils";
import type { Order, Paginated } from "@/lib/types";
import { endOfDay, startOfDay } from "date-fns";

export default function OrdersPage() {
  const money = useMoney();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [type, setType] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const debounced = useDebounce(search, 250);

  const params = cleanParams({
    page,
    limit: 20,
    search: debounced || undefined,
    status: status || undefined,
    type: type || undefined,
    paymentStatus: paymentStatus || undefined,
    from: from ? startOfDay(fromDateInput(from)).toISOString() : undefined,
    to: to ? endOfDay(fromDateInput(to)).toISOString() : undefined,
  });

  const { data, isLoading } = useQuery({
    queryKey: ["orders", params],
    queryFn: async () => (await api.get<Paginated<Order>>("/orders", { params })).data,
    placeholderData: keepPreviousData,
  });

  const hasFilters = !!(search || status || type || paymentStatus || from || to);

  const resetFilters = () => {
    setSearch("");
    setStatus("");
    setType("");
    setPaymentStatus("");
    setFrom("");
    setTo("");
    setPage(1);
  };

  return (
    <PageContainer>
      <PageHeader
        title="Orders"
        description="Track, manage, and settle all dine-in, takeaway, and delivery orders."
        actions={
          <Link href="/admin/pos">
            <Button>
              <Plus className="h-4 w-4" /> New Order
            </Button>
          </Link>
        }
      />

      <Card className="mb-5 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-[220px] flex-1">
            <Input
              icon={<Search />}
              placeholder="Search order # or customer…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <div className="w-40">
            <Select
              aria-label="Order status"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Statuses</option>
              {ORDER_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {titleCase(s)}
                </option>
              ))}
            </Select>
          </div>
          <div className="w-36">
            <Select
              aria-label="Order type"
              value={type}
              onChange={(e) => {
                setType(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Types</option>
              {ORDER_TYPES.map((t) => (
                <option key={t} value={t}>
                  {orderTypeLabel[t]}
                </option>
              ))}
            </Select>
          </div>
          <div className="w-40">
            <Select
              aria-label="Payment status"
              value={paymentStatus}
              onChange={(e) => {
                setPaymentStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Payments</option>
              {PAYMENT_STATUSES.map((ps) => (
                <option key={ps} value={ps}>
                  {titleCase(ps)}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex items-center gap-1.5 rounded-[10px] border border-border bg-surface px-2.5 py-2 text-xs">
            <input
              type="date"
              aria-label="From date"
              value={from}
              onChange={(e) => {
                setFrom(e.target.value);
                setPage(1);
              }}
              className="bg-transparent outline-none"
            />
            <span className="text-muted">→</span>
            <input
              type="date"
              aria-label="To date"
              value={to}
              onChange={(e) => {
                setTo(e.target.value);
                setPage(1);
              }}
              className="bg-transparent outline-none"
            />
          </div>
          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={resetFilters}>
              <RotateCcw className="h-4 w-4" /> Clear
            </Button>
          )}
        </div>
      </Card>

      <Card className="overflow-hidden">
        {isLoading ? (
          <TableSkeleton rows={8} cols={8} />
        ) : !data?.data.length ? (
          <EmptyState
            icon={ReceiptText}
            title="No orders found"
            description={hasFilters ? "Try adjusting your search or filter criteria." : "Create your first order from the POS terminal."}
            action={
              hasFilters ? (
                <Button variant="outline" onClick={resetFilters}>
                  Clear Filters
                </Button>
              ) : (
                <Link href="/admin/pos">
                  <Button>Open POS</Button>
                </Link>
              )
            }
          />
        ) : (
          <>
            <Table>
              <THead>
                <tr>
                  <Th>Order</Th>
                  <Th>Type / Table</Th>
                  <Th>Customer</Th>
                  <Th>Items</Th>
                  <Th>Status</Th>
                  <Th>Payment</Th>
                  <Th className="text-right">Total</Th>
                  <Th>Time</Th>
                </tr>
              </THead>
              <tbody>
                {data.data.map((order, idx) => (
                  <Tr key={order.id} index={idx} onClick={() => setSelectedId(order.id)}>
                    <Td>
                      <span className="font-extrabold tabular">#{order.orderNumber}</span>
                    </Td>
                    <Td>
                      <div className="flex items-center gap-1.5">
                        <Badge tone="slate">{orderTypeLabel[order.type]}</Badge>
                        {order.table && <span className="text-xs font-semibold text-muted">{order.table.name}</span>}
                      </div>
                    </Td>
                    <Td>
                      <span className="font-medium">{order.customer?.name ?? "Walk-in"}</span>
                    </Td>
                    <Td>
                      <span className="tabular text-muted">{order.items.length} items</span>
                    </Td>
                    <Td>
                      <OrderStatusBadge status={order.status} />
                    </Td>
                    <Td>
                      <PaymentStatusBadge status={order.paymentStatus} />
                    </Td>
                    <Td className="text-right font-bold tabular">{money(order.total)}</Td>
                    <Td className="whitespace-nowrap text-xs text-muted">
                      {format(new Date(order.createdAt), "dd MMM, HH:mm")}
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
            <Pagination
              page={data.meta.page}
              totalPages={data.meta.totalPages}
              total={data.meta.total}
              onChange={setPage}
            />
          </>
        )}
      </Card>

      <OrderDrawer orderId={selectedId} onClose={() => setSelectedId(null)} />
    </PageContainer>
  );
}
