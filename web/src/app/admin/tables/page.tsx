"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { motion } from "framer-motion";
import {
  Armchair,
  Plus,
  Users,
  Settings2,
  Pencil,
  Trash2,
  ExternalLink,
  ShoppingBag,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { PageContainer } from "@/components/admin/admin-shell";
import {
  Badge,
  Button,
  Card,
  Chips,
  ConfirmDialog,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Skeleton,
  Switch,
  TableStatusBadge,
} from "@/components/ui";
import { api, getErrorMessage } from "@/lib/api";
import { useMoney, useTables } from "@/lib/queries";
import { isMgmt } from "@/lib/roles";
import { useAuth } from "@/store/auth";
import { TABLE_STATUSES, tableStatusTone } from "@/lib/constants";
import { cn, titleCase } from "@/lib/utils";
import type { DiningTable, TableStatus } from "@/lib/types";

const tableSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  capacity: z.coerce.number().int().min(1, "Min 1 seat").max(50),
  area: z.string().trim().min(1, "Area is required"),
  isActive: z.boolean().default(true),
});

const STATUS_BORDER: Record<TableStatus, string> = {
  AVAILABLE: "border-emerald-500/40 bg-emerald-500/[0.04]",
  OCCUPIED: "border-orange-500/50 bg-orange-500/[0.06]",
  RESERVED: "border-blue-500/45 bg-blue-500/[0.05]",
  CLEANING: "border-amber-500/45 bg-amber-500/[0.05]",
};

export default function TablesPage() {
  const money = useMoney();
  const user = useAuth((s) => s.user);
  const mgmt = isMgmt(user?.role);
  const qc = useQueryClient();

  const [areaFilter, setAreaFilter] = useState("ALL");
  const [manageMode, setManageMode] = useState(false);
  const [selected, setSelected] = useState<DiningTable | null>(null);
  const [editing, setEditing] = useState<DiningTable | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<DiningTable | null>(null);

  const { data: tables = [], isLoading } = useTables();

  const areas = useMemo(() => {
    const set = new Set<string>();
    tables.forEach((t) => set.add(t.area || "Main Hall"));
    return Array.from(set);
  }, [tables]);

  const filtered = useMemo(
    () => (areaFilter === "ALL" ? tables : tables.filter((t) => (t.area || "Main Hall") === areaFilter)),
    [tables, areaFilter],
  );

  const grouped = useMemo(() => {
    const map = new Map<string, DiningTable[]>();
    for (const t of filtered) {
      const key = t.area || "Main Hall";
      const arr = map.get(key) ?? [];
      arr.push(t);
      map.set(key, arr);
    }
    return Array.from(map.entries());
  }, [filtered]);

  const counts = useMemo(() => {
    const c: Record<TableStatus, number> = { AVAILABLE: 0, OCCUPIED: 0, RESERVED: 0, CLEANING: 0 };
    tables.forEach((t) => {
      c[t.status] = (c[t.status] ?? 0) + 1;
    });
    return c;
  }, [tables]);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(tableSchema),
    defaultValues: { name: "", capacity: 4, area: "Main Hall", isActive: true },
  });

  useEffect(() => {
    if (formOpen) {
      if (editing) {
        reset({ name: editing.name, capacity: editing.capacity, area: editing.area, isActive: editing.isActive });
      } else {
        reset({ name: "", capacity: 4, area: areas[0] ?? "Main Hall", isActive: true });
      }
    }
  }, [formOpen, editing, reset, areas]);

  const setStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: TableStatus }) =>
      (await api.patch<DiningTable>(`/tables/${id}/status`, { status })).data,
    onSuccess: (updated) => {
      toast.success(`Table ${updated.name} is now ${titleCase(updated.status)}`);
      setSelected(updated);
      qc.invalidateQueries({ queryKey: ["tables"] });
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const saveTable = useMutation({
    mutationFn: async (v: z.infer<typeof tableSchema>) => {
      if (editing) return (await api.patch<DiningTable>(`/tables/${editing.id}`, v)).data;
      return (await api.post<DiningTable>("/tables", v)).data;
    },
    onSuccess: () => {
      toast.success(editing ? "Table updated" : "Table created");
      setFormOpen(false);
      setEditing(null);
      qc.invalidateQueries({ queryKey: ["tables"] });
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const deleteTable = useMutation({
    mutationFn: async (id: string) => api.delete(`/tables/${id}`),
    onSuccess: () => {
      toast.success("Table removed");
      setDeleting(null);
      qc.invalidateQueries({ queryKey: ["tables"] });
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  return (
    <PageContainer>
      <PageHeader
        title="Tables & Floor Plan"
        description="Monitor table occupancy, start dine-in orders, or manage floor seating."
        actions={
          <>
            {mgmt && (
              <Button variant={manageMode ? "soft" : "outline"} onClick={() => setManageMode((m) => !m)}>
                <Settings2 className="h-4 w-4" /> {manageMode ? "Done Managing" : "Manage Tables"}
              </Button>
            )}
            {mgmt && (
              <Button
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="h-4 w-4" /> Add Table
              </Button>
            )}
          </>
        }
      />

      {/* Status summary + area chips */}
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <Chips
          value={areaFilter}
          onChange={setAreaFilter}
          items={[
            { value: "ALL", label: `All Areas (${tables.length})` },
            ...areas.map((a) => ({ value: a, label: a })),
          ]}
        />
        <div className="flex flex-wrap gap-2">
          {TABLE_STATUSES.map((st) => (
            <Badge key={st} tone={tableStatusTone[st]} dot>
              {titleCase(st)}: <span className="font-extrabold tabular">{counts[st]}</span>
            </Badge>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-36 rounded-2xl" />
          ))}
        </div>
      ) : grouped.length === 0 ? (
        <Card>
          <EmptyState
            icon={Armchair}
            title="No tables configured"
            description="Add your dining room tables to start managing floor service."
            action={
              mgmt && (
                <Button
                  onClick={() => {
                    setEditing(null);
                    setFormOpen(true);
                  }}
                >
                  <Plus className="h-4 w-4" /> Add First Table
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <div className="space-y-8">
          {grouped.map(([area, areaTables]) => (
            <section key={area}>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-extrabold tracking-wider text-muted uppercase">{area}</h2>
                <span className="text-xs text-muted">{areaTables.length} tables</span>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {areaTables.map((table, idx) => (
                  <motion.div
                    key={table.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: Math.min(idx, 12) * 0.03, duration: 0.28 }}
                  >
                    <Card
                      hover
                      onClick={() => {
                        if (manageMode) {
                          setEditing(table);
                          setFormOpen(true);
                        } else {
                          setSelected(table);
                        }
                      }}
                      className={cn(
                        "cursor-pointer border-2 p-4 transition-all",
                        STATUS_BORDER[table.status],
                        !table.isActive && "opacity-60",
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-xl font-extrabold tracking-tight">{table.name}</h3>
                          <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted">
                            <Users className="h-3.5 w-3.5" /> {table.capacity} seats
                          </p>
                        </div>
                        <TableStatusBadge status={table.status} />
                      </div>

                      {table.activeOrder ? (
                        <div className="mt-4 rounded-xl bg-surface/90 p-2.5 text-xs shadow-sm ring-1 ring-border/70">
                          <div className="flex items-center justify-between">
                            <span className="font-bold tabular">Order #{table.activeOrder.orderNumber}</span>
                            <span className="font-extrabold text-primary tabular">{money(table.activeOrder.total)}</span>
                          </div>
                          <p className="mt-0.5 text-muted">
                            {table.activeOrder.itemsCount} items · {titleCase(table.activeOrder.status)}
                          </p>
                        </div>
                      ) : (
                        <div className="mt-4 flex items-center justify-between text-xs text-muted">
                          <span>{table.status === "AVAILABLE" ? "Ready for guests" : titleCase(table.status)}</span>
                          {manageMode && (
                            <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                              <Button
                                size="icon-sm"
                                variant="ghost"
                                aria-label="Edit table"
                                onClick={() => {
                                  setEditing(table);
                                  setFormOpen(true);
                                }}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                size="icon-sm"
                                variant="ghost"
                                aria-label="Delete table"
                                className="text-danger"
                                onClick={() => setDeleting(table)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          )}
                        </div>
                      )}
                    </Card>
                  </motion.div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Table Action Modal */}
      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected ? `Table ${selected.name}` : ""}
        description={selected ? `${selected.area} · ${selected.capacity} seats` : undefined}
        size="sm"
      >
        {selected && (
          <div className="space-y-5">
            <div className="flex items-center justify-between rounded-xl border border-border bg-surface-2/50 px-4 py-3">
              <span className="text-sm font-semibold">Current Status</span>
              <TableStatusBadge status={selected.status} />
            </div>

            {selected.activeOrder ? (
              <div className="space-y-3 rounded-2xl border border-primary/30 bg-primary-soft/60 p-4">
                <div className="flex items-center justify-between">
                  <span className="font-bold">Active Order #{selected.activeOrder.orderNumber}</span>
                  <span className="font-extrabold text-primary tabular">{money(selected.activeOrder.total)}</span>
                </div>
                <p className="text-xs text-muted">
                  {selected.activeOrder.itemsCount} items · Status: {titleCase(selected.activeOrder.status)}
                </p>
                <Link href={`/admin/pos?orderId=${selected.activeOrder.id}`} onClick={() => setSelected(null)}>
                  <Button className="w-full">
                    <ExternalLink className="h-4 w-4" /> Open Active Order in POS
                  </Button>
                </Link>
              </div>
            ) : (
              <Link href={`/admin/pos?tableId=${selected.id}`} onClick={() => setSelected(null)}>
                <Button className="w-full" size="lg">
                  <ShoppingBag className="h-4 w-4" /> Start New Dine-in Order
                </Button>
              </Link>
            )}

            <div>
              <p className="mb-2 text-xs font-bold tracking-wider text-muted uppercase">Change Status</p>
              <div className="grid grid-cols-2 gap-2">
                {TABLE_STATUSES.map((st) => (
                  <Button
                    key={st}
                    size="sm"
                    variant={selected.status === st ? "primary" : "outline"}
                    disabled={setStatus.isPending}
                    onClick={() => setStatus.mutate({ id: selected.id, status: st })}
                  >
                    {st === "CLEANING" && <Sparkles className="h-3.5 w-3.5" />}
                    {titleCase(st)}
                  </Button>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Create / Edit Table Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Table ${editing.name}` : "Add Table"}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="table-form" loading={saveTable.isPending}>
              {editing ? "Save Changes" : "Create Table"}
            </Button>
          </>
        }
      >
        <form id="table-form" onSubmit={handleSubmit((v) => saveTable.mutate(v))} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Table Name" required error={errors.name?.message}>
              {(id) => <Input id={id} placeholder="T12" {...register("name")} invalid={!!errors.name} />}
            </Field>
            <Field label="Capacity" required error={errors.capacity?.message}>
              {(id) => <Input id={id} type="number" min={1} max={50} {...register("capacity")} invalid={!!errors.capacity} />}
            </Field>
          </div>
          <Field label="Area / Zone" required error={errors.area?.message}>
            {(id) => <Input id={id} placeholder="Main Hall, Terrace, VIP" {...register("area")} invalid={!!errors.area} />}
          </Field>
          <div className="flex items-center justify-between rounded-xl border border-border px-3.5 py-2.5">
            <span className="text-sm font-semibold">Active</span>
            <Switch checked={!!watch("isActive")} onChange={(v) => setValue("isActive", v)} label="Active" />
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteTable.mutate(deleting.id)}
        loading={deleteTable.isPending}
        title={`Delete table ${deleting?.name}?`}
        description="This permanently removes the table from your floor plan."
        confirmLabel="Delete Table"
      />
    </PageContainer>
  );
}
