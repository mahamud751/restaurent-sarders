"use client";

import { useState } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { format, startOfDay, endOfDay } from "date-fns";
import { History, RotateCcw } from "lucide-react";
import { PageContainer } from "@/components/admin/admin-shell";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  PageHeader,
  Pagination,
  RoleBadge,
  Select,
  Table,
  TableSkeleton,
  Td,
  Th,
  THead,
  Tr,
} from "@/components/ui";
import { api, cleanParams } from "@/lib/api";
import { useDebounce } from "@/lib/hooks";
import { fromDateInput } from "@/lib/utils";
import type { ActivityLog, Paginated, User } from "@/lib/types";

const ENTITIES = ["Order", "Table", "MenuItem", "Category", "Reservation", "Inventory", "Customer", "User", "Discount", "Expense", "Settings"];

export default function ActivityPage() {
  const [page, setPage] = useState(1);
  const [userId, setUserId] = useState("");
  const [entity, setEntity] = useState("");
  const [action, setAction] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const debouncedAction = useDebounce(action, 250);

  const { data: users = [] } = useQuery({
    queryKey: ["users", {}],
    queryFn: async () => (await api.get<User[]>("/users")).data,
  });

  const params = cleanParams({
    page,
    limit: 25,
    userId: userId || undefined,
    entity: entity || undefined,
    action: debouncedAction || undefined,
    from: from ? startOfDay(fromDateInput(from)).toISOString() : undefined,
    to: to ? endOfDay(fromDateInput(to)).toISOString() : undefined,
  });

  const { data, isLoading } = useQuery({
    queryKey: ["activity", params],
    queryFn: async () => (await api.get<Paginated<ActivityLog>>("/activity-logs", { params })).data,
    placeholderData: keepPreviousData,
  });

  const hasFilters = !!(userId || entity || action || from || to);

  return (
    <PageContainer>
      <PageHeader
        title="Activity Log"
        description="Audit trail of orders, payments, inventory movements, and administrative actions."
      />

      <Card className="mb-5 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-44">
            <Select
              aria-label="Filter by staff"
              value={userId}
              onChange={(e) => {
                setUserId(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Staff</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="w-40">
            <Select
              aria-label="Filter by entity"
              value={entity}
              onChange={(e) => {
                setEntity(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Entities</option>
              {ENTITIES.map((ent) => (
                <option key={ent} value={ent}>
                  {ent}
                </option>
              ))}
            </Select>
          </div>
          <div className="w-48">
            <Input
              placeholder="Filter action (e.g. CREATE)"
              value={action}
              onChange={(e) => {
                setAction(e.target.value);
                setPage(1);
              }}
            />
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
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setUserId("");
                setEntity("");
                setAction("");
                setFrom("");
                setTo("");
                setPage(1);
              }}
            >
              <RotateCcw className="h-4 w-4" /> Clear
            </Button>
          )}
        </div>
      </Card>

      <Card className="overflow-hidden">
        {isLoading ? (
          <TableSkeleton rows={8} cols={5} />
        ) : !data?.data.length ? (
          <EmptyState icon={History} title="No activity logs" description="Matching audit events will appear here." />
        ) : (
          <>
            <Table>
              <THead>
                <tr>
                  <Th>Timestamp</Th>
                  <Th>User</Th>
                  <Th>Action</Th>
                  <Th>Entity</Th>
                  <Th>Details</Th>
                </tr>
              </THead>
              <tbody>
                {data.data.map((log, idx) => (
                  <Tr key={log.id} index={idx}>
                    <Td className="whitespace-nowrap text-xs text-muted tabular">
                      {format(new Date(log.createdAt), "dd MMM yyyy · HH:mm:ss")}
                    </Td>
                    <Td>
                      {log.user ? (
                        <div className="flex items-center gap-2">
                          <span className="font-semibold">{log.user.name}</span>
                          <RoleBadge role={log.user.role} />
                        </div>
                      ) : (
                        <span className="text-xs text-muted">System</span>
                      )}
                    </Td>
                    <Td>
                      <Badge tone="primary">{log.action}</Badge>
                    </Td>
                    <Td>
                      <span className="font-semibold">{log.entity}</span>
                      {log.entityId && (
                        <span className="ml-1.5 font-mono text-[11px] text-muted">{log.entityId.slice(0, 8)}</span>
                      )}
                    </Td>
                    <Td className="max-w-md truncate font-mono text-xs text-muted">
                      {log.details ? JSON.stringify(log.details) : "—"}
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
    </PageContainer>
  );
}
