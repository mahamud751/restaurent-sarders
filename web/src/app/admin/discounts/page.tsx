"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { format } from "date-fns";
import { TicketPercent, Plus, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageContainer } from "@/components/admin/admin-shell";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  Switch,
  Table,
  TableSkeleton,
  Td,
  Th,
  THead,
  Tr,
} from "@/components/ui";
import { api, getErrorMessage } from "@/lib/api";
import { useMoney } from "@/lib/queries";
import { toDateInput } from "@/lib/utils";
import type { Discount, DiscountType } from "@/lib/types";

const schema = z.object({
  name: z.string().trim().min(2, "Name is required"),
  code: z.string().trim().min(2, "Code is required"),
  type: z.enum(["PERCENT", "FIXED"]),
  value: z.coerce.number().positive("Value must be positive"),
  minOrder: z.coerce.number().min(0).default(0),
  isActive: z.boolean().default(true),
  expiresAt: z.string().optional(),
});

export default function DiscountsPage() {
  const money = useMoney();
  const qc = useQueryClient();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Discount | null>(null);
  const [deleting, setDeleting] = useState<Discount | null>(null);

  const { data: discounts = [], isLoading } = useQuery({
    queryKey: ["discounts"],
    queryFn: async () => (await api.get<Discount[]>("/discounts")).data,
  });

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      code: "",
      type: "PERCENT" as DiscountType,
      value: 10,
      minOrder: 0,
      isActive: true,
      expiresAt: "",
    },
  });

  useEffect(() => {
    if (formOpen) {
      if (editing) {
        reset({
          name: editing.name,
          code: editing.code,
          type: editing.type,
          value: editing.value,
          minOrder: editing.minOrder ?? 0,
          isActive: editing.isActive,
          expiresAt: editing.expiresAt ? toDateInput(new Date(editing.expiresAt)) : "",
        });
      } else {
        reset({ name: "", code: "", type: "PERCENT", value: 10, minOrder: 0, isActive: true, expiresAt: "" });
      }
    }
  }, [formOpen, editing, reset]);

  const save = useMutation({
    mutationFn: async (v: z.infer<typeof schema>) => {
      const payload = {
        name: v.name,
        code: v.code.toUpperCase(),
        type: v.type,
        value: v.value,
        minOrder: v.minOrder,
        isActive: v.isActive,
        expiresAt: v.expiresAt ? new Date(`${v.expiresAt}T23:59:59`).toISOString() : null,
      };
      if (editing) return (await api.patch<Discount>(`/discounts/${editing.id}`, payload)).data;
      return (await api.post<Discount>("/discounts", payload)).data;
    },
    onSuccess: () => {
      toast.success(editing ? "Discount updated" : "Discount created");
      setFormOpen(false);
      setEditing(null);
      qc.invalidateQueries({ queryKey: ["discounts"] });
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const toggle = useMutation({
    mutationFn: async (d: Discount) => (await api.patch<Discount>(`/discounts/${d.id}`, { isActive: !d.isActive })).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["discounts"] }),
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => api.delete(`/discounts/${id}`),
    onSuccess: () => {
      toast.success("Discount deleted");
      setDeleting(null);
      qc.invalidateQueries({ queryKey: ["discounts"] });
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  return (
    <PageContainer>
      <PageHeader
        title="Discounts & Promo Codes"
        description="Create percentage or fixed-amount promotions for the POS terminal."
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> New Discount
          </Button>
        }
      />

      <Card className="overflow-hidden">
        {isLoading ? (
          <TableSkeleton rows={5} cols={7} />
        ) : discounts.length === 0 ? (
          <EmptyState
            icon={TicketPercent}
            title="No discounts yet"
            description="Add a promo code like WELCOME10 to reward guests."
            action={
              <Button
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="h-4 w-4" /> Create Discount
              </Button>
            }
          />
        ) : (
          <Table>
            <THead>
              <tr>
                <Th>Name</Th>
                <Th>Code</Th>
                <Th>Value</Th>
                <Th>Min Order</Th>
                <Th>Expires</Th>
                <Th>Active</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </THead>
            <tbody>
              {discounts.map((d, idx) => (
                <Tr key={d.id} index={idx}>
                  <Td className="font-bold">{d.name}</Td>
                  <Td>
                    <Badge tone="primary" className="font-mono">
                      {d.code}
                    </Badge>
                  </Td>
                  <Td className="font-extrabold tabular">
                    {d.type === "PERCENT" ? `${d.value}%` : money(d.value)}
                  </Td>
                  <Td className="tabular text-muted">{d.minOrder > 0 ? money(d.minOrder) : "None"}</Td>
                  <Td className="text-xs text-muted">
                    {d.expiresAt ? format(new Date(d.expiresAt), "dd MMM yyyy") : "No expiry"}
                  </Td>
                  <Td>
                    <Switch checked={d.isActive} onChange={() => toggle.mutate(d)} label={`Toggle ${d.code}`} />
                  </Td>
                  <Td className="text-right">
                    <div className="inline-flex items-center gap-1">
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label="Edit"
                        onClick={() => {
                          setEditing(d);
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
                        onClick={() => setDeleting(d)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit ${editing.code}` : "New Discount"}
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="disc-form" loading={save.isPending}>
              {editing ? "Save Changes" : "Create Discount"}
            </Button>
          </>
        }
      >
        <form id="disc-form" onSubmit={handleSubmit((v) => save.mutate(v))} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Campaign Name" required error={errors.name?.message}>
              {(id) => <Input id={id} placeholder="Welcome Offer" {...register("name")} />}
            </Field>
            <Field label="Promo Code" required error={errors.code?.message}>
              {(id) => <Input id={id} placeholder="WELCOME10" className="uppercase" {...register("code")} />}
            </Field>
            <Field label="Type" required>
              {(id) => (
                <Select id={id} {...register("type")}>
                  <option value="PERCENT">Percentage (%)</option>
                  <option value="FIXED">Fixed Amount</option>
                </Select>
              )}
            </Field>
            <Field label="Value" required error={errors.value?.message}>
              {(id) => <Input id={id} type="number" step="0.01" {...register("value")} />}
            </Field>
            <Field label="Minimum Order" error={errors.minOrder?.message}>
              {(id) => <Input id={id} type="number" step="0.01" {...register("minOrder")} />}
            </Field>
            <Field label="Expiry Date (optional)">
              {(id) => <Input id={id} type="date" {...register("expiresAt")} />}
            </Field>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-border px-3.5 py-2.5">
            <span className="text-sm font-semibold">Active</span>
            <Switch checked={!!watch("isActive")} onChange={(v) => setValue("isActive", v)} label="Active" />
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
        loading={remove.isPending}
        title={`Delete ${deleting?.code}?`}
        description="Existing orders using this discount are unaffected."
        confirmLabel="Delete"
      />
    </PageContainer>
  );
}
