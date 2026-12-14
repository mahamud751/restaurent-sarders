"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { format } from "date-fns";
import {
  Boxes,
  Plus,
  Search,
  AlertTriangle,
  ArrowUpDown,
  History,
  Pencil,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { PageContainer } from "@/components/admin/admin-shell";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Drawer,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  Skeleton,
  Table,
  TableSkeleton,
  Td,
  Textarea,
  Th,
  THead,
  Tr,
} from "@/components/ui";
import { api, cleanParams, getErrorMessage } from "@/lib/api";
import { useMoney } from "@/lib/queries";
import { useDebounce } from "@/lib/hooks";
import { isMgmt } from "@/lib/roles";
import { useAuth } from "@/store/auth";
import { movementTone } from "@/lib/constants";
import { cn, titleCase } from "@/lib/utils";
import type { InventoryItem, StockMovementType } from "@/lib/types";

const itemSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  unit: z.string().trim().min(1, "Unit is required"),
  quantity: z.coerce.number().min(0),
  minQuantity: z.coerce.number().min(0),
  costPerUnit: z.coerce.number().min(0),
  supplier: z.string().trim().optional(),
});

const moveSchema = z.object({
  type: z.enum(["IN", "OUT", "ADJUSTMENT", "WASTE"]),
  quantity: z.coerce.number().positive("Enter a positive quantity"),
  note: z.string().max(300).optional(),
});

export default function InventoryPage() {
  const money = useMoney();
  const user = useAuth((s) => s.user);
  const mgmt = isMgmt(user?.role);
  const qc = useQueryClient();

  const [search, setSearch] = useState("");
  const [lowOnly, setLowOnly] = useState(false);
  const debounced = useDebounce(search, 250);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<InventoryItem | null>(null);
  const [deleting, setDeleting] = useState<InventoryItem | null>(null);
  const [moveTarget, setMoveTarget] = useState<InventoryItem | null>(null);
  const [historyId, setHistoryId] = useState<string | null>(null);

  const params = cleanParams({ search: debounced || undefined, lowStock: lowOnly ? true : undefined });

  const { data: items = [], isLoading } = useQuery({
    queryKey: ["inventory", params],
    queryFn: async () => (await api.get<InventoryItem[]>("/inventory", { params })).data,
  });

  const { data: detail, isLoading: detailLoading } = useQuery({
    queryKey: ["inventory", "detail", historyId],
    queryFn: async () => (await api.get<InventoryItem>(`/inventory/${historyId}`)).data,
    enabled: !!historyId,
  });

  const itemForm = useForm({
    resolver: zodResolver(itemSchema),
    defaultValues: { name: "", unit: "kg", quantity: 0, minQuantity: 5, costPerUnit: 0, supplier: "" },
  });

  const moveForm = useForm({
    resolver: zodResolver(moveSchema),
    defaultValues: { type: "IN" as StockMovementType, quantity: 1, note: "" },
  });

  useEffect(() => {
    if (formOpen) {
      if (editing) {
        itemForm.reset({
          name: editing.name,
          unit: editing.unit,
          quantity: editing.quantity,
          minQuantity: editing.minQuantity,
          costPerUnit: editing.costPerUnit,
          supplier: editing.supplier ?? "",
        });
      } else {
        itemForm.reset({ name: "", unit: "kg", quantity: 0, minQuantity: 5, costPerUnit: 0, supplier: "" });
      }
    }
  }, [formOpen, editing, itemForm]);

  useEffect(() => {
    if (moveTarget) {
      moveForm.reset({ type: "IN", quantity: 1, note: "" });
    }
  }, [moveTarget, moveForm]);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["inventory"] });
    qc.invalidateQueries({ queryKey: ["reports"] });
  };

  const saveItem = useMutation({
    mutationFn: async (v: z.infer<typeof itemSchema>) => {
      const payload = { ...v, supplier: v.supplier || undefined };
      if (editing) return (await api.patch<InventoryItem>(`/inventory/${editing.id}`, payload)).data;
      return (await api.post<InventoryItem>("/inventory", payload)).data;
    },
    onSuccess: () => {
      toast.success(editing ? "Inventory item updated" : "Inventory item added");
      setFormOpen(false);
      setEditing(null);
      invalidate();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const recordMove = useMutation({
    mutationFn: async (v: z.infer<typeof moveSchema>) =>
      (await api.post<InventoryItem>(`/inventory/${moveTarget?.id}/movements`, v)).data,
    onSuccess: () => {
      toast.success("Stock movement recorded");
      setMoveTarget(null);
      invalidate();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const removeItem = useMutation({
    mutationFn: async (id: string) => api.delete(`/inventory/${id}`),
    onSuccess: () => {
      toast.success("Item deleted");
      setDeleting(null);
      invalidate();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const lowCount = items.filter((i) => i.isLowStock || i.quantity <= i.minQuantity).length;

  return (
    <PageContainer>
      <PageHeader
        title="Inventory"
        description="Monitor ingredient stock levels, log restocks or waste, and prevent shortages."
        actions={
          mgmt && (
            <Button
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> Add Item
            </Button>
          )
        }
      />

      <Card className="mb-5 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-[220px] flex-1">
            <Input
              icon={<Search />}
              placeholder="Search ingredients or suppliers…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Button variant={lowOnly ? "danger" : "outline"} size="sm" onClick={() => setLowOnly((v) => !v)}>
            <AlertTriangle className="h-4 w-4" /> Low Stock ({lowCount})
          </Button>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {isLoading ? (
          <TableSkeleton rows={7} cols={7} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Boxes}
            title="No inventory items"
            description={lowOnly ? "All stock levels are healthy!" : "Add ingredients to start tracking stock."}
            action={
              lowOnly ? (
                <Button variant="outline" onClick={() => setLowOnly(false)}>
                  Show All Items
                </Button>
              ) : mgmt ? (
                <Button
                  onClick={() => {
                    setEditing(null);
                    setFormOpen(true);
                  }}
                >
                  <Plus className="h-4 w-4" /> Add Item
                </Button>
              ) : undefined
            }
          />
        ) : (
          <Table>
            <THead>
              <tr>
                <Th>Ingredient</Th>
                <Th>Stock</Th>
                <Th>Min Level</Th>
                <Th>Cost / Unit</Th>
                <Th>Supplier</Th>
                <Th>Status</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </THead>
            <tbody>
              {items.map((item, idx) => {
                const low = item.isLowStock ?? item.quantity <= item.minQuantity;
                return (
                  <Tr key={item.id} index={idx} className={cn(low && "bg-red-500/[0.04]")}>
                    <Td className="font-bold">{item.name}</Td>
                    <Td className="font-extrabold tabular">
                      {item.quantity} <span className="font-normal text-muted">{item.unit}</span>
                    </Td>
                    <Td className="tabular text-muted">
                      {item.minQuantity} {item.unit}
                    </Td>
                    <Td className="tabular">{money(item.costPerUnit)}</Td>
                    <Td className="text-muted">{item.supplier ?? "—"}</Td>
                    <Td>
                      {low ? (
                        <Badge tone="red" dot>
                          Low Stock
                        </Badge>
                      ) : (
                        <Badge tone="emerald" dot>
                          In Stock
                        </Badge>
                      )}
                    </Td>
                    <Td className="text-right">
                      <div className="inline-flex items-center gap-1">
                        {mgmt && (
                          <Button size="xs" variant="soft" onClick={() => setMoveTarget(item)}>
                            <ArrowUpDown className="h-3.5 w-3.5" /> Adjust
                          </Button>
                        )}
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label="Movement history"
                          onClick={() => setHistoryId(item.id)}
                        >
                          <History className="h-4 w-4" />
                        </Button>
                        {mgmt && (
                          <>
                            <Button
                              size="icon-sm"
                              variant="ghost"
                              aria-label="Edit"
                              onClick={() => {
                                setEditing(item);
                                setFormOpen(true);
                              }}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              size="icon-sm"
                              variant="ghost"
                              aria-label="Delete"
                              className="text-danger"
                              onClick={() => setDeleting(item)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </>
                        )}
                      </div>
                    </Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Card>

      {/* Create / Edit Item Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit ${editing.name}` : "Add Inventory Item"}
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="inv-form" loading={saveItem.isPending}>
              {editing ? "Save Changes" : "Create Item"}
            </Button>
          </>
        }
      >
        <form id="inv-form" onSubmit={itemForm.handleSubmit((v) => saveItem.mutate(v))} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Item Name" required error={itemForm.formState.errors.name?.message}>
              {(id) => <Input id={id} placeholder="Ribeye Beef" {...itemForm.register("name")} />}
            </Field>
            <Field label="Unit" required error={itemForm.formState.errors.unit?.message}>
              {(id) => <Input id={id} placeholder="kg, L, pcs" {...itemForm.register("unit")} />}
            </Field>
            <Field label="Current Quantity" required error={itemForm.formState.errors.quantity?.message}>
              {(id) => <Input id={id} type="number" step="0.01" {...itemForm.register("quantity")} />}
            </Field>
            <Field label="Min Quantity Alert" required error={itemForm.formState.errors.minQuantity?.message}>
              {(id) => <Input id={id} type="number" step="0.01" {...itemForm.register("minQuantity")} />}
            </Field>
            <Field label="Cost Per Unit" required error={itemForm.formState.errors.costPerUnit?.message}>
              {(id) => <Input id={id} type="number" step="0.01" {...itemForm.register("costPerUnit")} />}
            </Field>
            <Field label="Supplier">
              {(id) => <Input id={id} placeholder="Valley Farms" {...itemForm.register("supplier")} />}
            </Field>
          </div>
        </form>
      </Modal>

      {/* Stock Movement Modal */}
      <Modal
        open={!!moveTarget}
        onClose={() => setMoveTarget(null)}
        title={moveTarget ? `Adjust Stock · ${moveTarget.name}` : "Adjust Stock"}
        description={moveTarget ? `Current: ${moveTarget.quantity} ${moveTarget.unit}` : undefined}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setMoveTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" form="move-form" loading={recordMove.isPending}>
              Record Movement
            </Button>
          </>
        }
      >
        <form id="move-form" onSubmit={moveForm.handleSubmit((v) => recordMove.mutate(v))} className="space-y-4">
          <Field label="Movement Type" required>
            {(id) => (
              <Select id={id} {...moveForm.register("type")}>
                <option value="IN">Stock In (Add)</option>
                <option value="OUT">Stock Out (Subtract)</option>
                <option value="ADJUSTMENT">Adjustment (Set Exact Qty)</option>
                <option value="WASTE">Waste / Spoilage (Subtract)</option>
              </Select>
            )}
          </Field>
          <Field
            label={`Quantity (${moveTarget?.unit ?? ""})`}
            required
            error={moveForm.formState.errors.quantity?.message}
          >
            {(id) => <Input id={id} type="number" step="0.01" {...moveForm.register("quantity")} />}
          </Field>
          <Field label="Note">
            {(id) => <Textarea id={id} placeholder="Delivery invoice # or reason…" {...moveForm.register("note")} />}
          </Field>
        </form>
      </Modal>

      {/* Movement History Drawer */}
      <Drawer
        open={!!historyId}
        onClose={() => setHistoryId(null)}
        title={detail ? `${detail.name} · History` : "Stock History"}
        description={detail ? `Current stock: ${detail.quantity} ${detail.unit}` : undefined}
      >
        {detailLoading || !detail ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : !detail.movements?.length ? (
          <EmptyState icon={History} title="No stock movements yet" description="Restocks, usage, and adjustments will appear here." />
        ) : (
          <div className="space-y-2.5">
            {detail.movements.map((m) => (
              <div key={m.id} className="flex items-start justify-between gap-3 rounded-xl border border-border p-3.5 text-sm">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge tone={movementTone[m.type]}>{titleCase(m.type)}</Badge>
                    <span className="font-extrabold tabular">
                      {m.type === "IN" ? "+" : m.type === "ADJUSTMENT" ? "=" : "-"}
                      {m.quantity} {detail.unit}
                    </span>
                  </div>
                  {m.note && <p className="mt-1 text-xs text-muted">{m.note}</p>}
                  <p className="mt-1 text-[11px] text-muted">
                    {format(new Date(m.createdAt), "dd MMM yyyy · HH:mm")}
                    {m.user ? ` · ${m.user.name}` : ""}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && removeItem.mutate(deleting.id)}
        loading={removeItem.isPending}
        title={`Delete ${deleting?.name}?`}
        description="This removes the item and its movement history."
        confirmLabel="Delete"
      />
    </PageContainer>
  );
}
