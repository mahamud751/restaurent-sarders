"use client";

import { useEffect, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Mail, Pencil, Phone, Plus, Search, Star, Trash2, Users } from "lucide-react";
import { PageContainer } from "@/components/admin/admin-shell";
import {
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Pagination,
  Table,
  TableSkeleton,
  Td,
  Textarea,
  Th,
  THead,
  Tr,
} from "@/components/ui";
import { api, getErrorMessage } from "@/lib/api";
import { useMoney } from "@/lib/queries";
import { useDebounce } from "@/lib/hooks";
import { isMgmt } from "@/lib/roles";
import { useAuth } from "@/store/auth";
import type { Customer, Paginated } from "@/lib/types";
import { CustomerProfileDrawer, tierFor } from "./_components/customer-profile";

const schema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  phone: z.string().trim().max(30).optional(),
  email: z.union([z.literal(""), z.email("Enter a valid email")]).optional(),
  address: z.string().trim().max(300).optional(),
  notes: z.string().trim().max(1000).optional(),
  loyaltyPoints: z.coerce.number().int("Whole numbers only").min(0, "Cannot be negative").optional(),
});

const LIMIT = 15;

export default function CustomersPage() {
  const user = useAuth((s) => s.user);
  const mgmt = isMgmt(user?.role);
  const money = useMoney();
  const qc = useQueryClient();

  const [search, setSearch] = useState("");
  const debounced = useDebounce(search.trim(), 350);
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Customer | null>(null);
  const [profileId, setProfileId] = useState<string | null>(null);

  const params = { search: debounced || undefined, page, limit: LIMIT };
  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["customers", params],
    queryFn: async () => (await api.get<Paginated<Customer>>("/customers", { params })).data,
    placeholderData: keepPreviousData,
  });

  const del = useMutation({
    mutationFn: async (id: string) => api.delete(`/customers/${id}`),
    onSuccess: () => {
      toast.success("Customer deleted");
      setDeleting(null);
      qc.invalidateQueries({ queryKey: ["customers"] });
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (c: Customer) => {
    setEditing(c);
    setFormOpen(true);
  };

  const rows = data?.data ?? [];

  return (
    <PageContainer>
      <PageHeader
        title="Customers"
        description="Your guests, their visits and loyalty rewards."
        actions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" /> New customer
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="w-full sm:max-w-sm">
          <Input
            icon={<Search />}
            placeholder="Search name, phone or email…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            aria-label="Search customers"
          />
        </div>
        {isFetching && !isLoading && <span className="text-xs text-muted">Updating…</span>}
      </div>

      <Card className="overflow-hidden">
        {isLoading ? (
          <TableSkeleton rows={8} cols={6} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={Users}
            title={debounced ? "No customers match your search" : "No customers yet"}
            description={debounced ? "Try a different name, phone or email." : "Add your first guest to start tracking visits and loyalty."}
            action={
              debounced ? (
                <Button variant="outline" onClick={() => setSearch("")}>
                  Clear search
                </Button>
              ) : (
                <Button onClick={openCreate}>
                  <Plus className="h-4 w-4" /> New customer
                </Button>
              )
            }
          />
        ) : (
          <>
            <Table>
              <THead>
                <tr>
                  <Th>Customer</Th>
                  <Th>Contact</Th>
                  <Th className="text-right">Visits</Th>
                  <Th className="text-right">Total spent</Th>
                  <Th>Loyalty</Th>
                  <Th className="text-right">Actions</Th>
                </tr>
              </THead>
              <tbody>
                {rows.map((c, i) => {
                  const tier = tierFor(c.loyaltyPoints);
                  return (
                    <Tr key={c.id} index={i} onClick={() => setProfileId(c.id)}>
                      <Td>
                        <div className="flex items-center gap-3">
                          <Avatar name={c.name} />
                          <div className="min-w-0">
                            <p className="truncate font-semibold">{c.name}</p>
                            <p className="truncate text-xs text-muted">{c.address || "No address"}</p>
                          </div>
                        </div>
                      </Td>
                      <Td>
                        <div className="space-y-0.5 text-xs">
                          <p className="flex items-center gap-1.5">
                            <Phone className="h-3.5 w-3.5 text-muted" />
                            {c.phone || <span className="text-muted">—</span>}
                          </p>
                          <p className="flex items-center gap-1.5">
                            <Mail className="h-3.5 w-3.5 text-muted" />
                            {c.email || <span className="text-muted">—</span>}
                          </p>
                        </div>
                      </Td>
                      <Td className="text-right font-semibold tabular">{c.visits}</Td>
                      <Td className="text-right font-bold tabular">{money(c.totalSpent)}</Td>
                      <Td>
                        <Badge tone={tier.tone}>
                          <Star className="h-3 w-3" />
                          <span className="tabular">{c.loyaltyPoints.toLocaleString()}</span> pts · {tier.name}
                        </Badge>
                      </Td>
                      <Td className="text-right">
                        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                          <Button size="icon-sm" variant="ghost" aria-label={`Edit ${c.name}`} onClick={() => openEdit(c)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          {mgmt && (
                            <Button
                              size="icon-sm"
                              variant="ghost"
                              className="text-danger hover:bg-red-500/10"
                              aria-label={`Delete ${c.name}`}
                              onClick={() => setDeleting(c)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </Td>
                    </Tr>
                  );
                })}
              </tbody>
            </Table>
            {data && (
              <Pagination
                className="border-t border-border"
                page={data.meta.page}
                totalPages={data.meta.totalPages}
                total={data.meta.total}
                onChange={setPage}
              />
            )}
          </>
        )}
      </Card>

      <CustomerFormModal open={formOpen} onClose={() => setFormOpen(false)} customer={editing} canEditPoints={mgmt} />

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && del.mutate(deleting.id)}
        loading={del.isPending}
        title="Delete customer?"
        description={`${deleting?.name ?? "This customer"} will be removed permanently. Past orders are kept.`}
        confirmLabel="Delete"
      />

      <CustomerProfileDrawer
        customerId={profileId}
        onClose={() => setProfileId(null)}
        onEdit={(c) => openEdit(c)}
      />
    </PageContainer>
  );
}

function CustomerFormModal({
  open,
  onClose,
  customer,
  canEditPoints,
}: {
  open: boolean;
  onClose: () => void;
  customer: Customer | null;
  canEditPoints: boolean;
}) {
  const qc = useQueryClient();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: "", phone: "", email: "", address: "", notes: "", loyaltyPoints: 0 },
  });

  useEffect(() => {
    if (!open) return;
    reset({
      name: customer?.name ?? "",
      phone: customer?.phone ?? "",
      email: customer?.email ?? "",
      address: customer?.address ?? "",
      notes: customer?.notes ?? "",
      loyaltyPoints: customer?.loyaltyPoints ?? 0,
    });
  }, [open, customer, reset]);

  const save = useMutation({
    mutationFn: async (values: z.output<typeof schema>) => {
      const body: Record<string, unknown> = {
        name: values.name,
        phone: values.phone || null,
        email: values.email || null,
        address: values.address || null,
        notes: values.notes || null,
      };
      if (customer) {
        if (canEditPoints && values.loyaltyPoints !== undefined && values.loyaltyPoints !== customer.loyaltyPoints) {
          body.loyaltyPoints = values.loyaltyPoints;
        }
        return (await api.patch<Customer>(`/customers/${customer.id}`, body)).data;
      }
      return (await api.post<Customer>("/customers", body)).data;
    },
    onSuccess: () => {
      toast.success(customer ? "Customer updated" : "Customer created");
      qc.invalidateQueries({ queryKey: ["customers"] });
      onClose();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={customer ? "Edit customer" : "New customer"}
      description={customer ? `Update ${customer.name}'s details` : "Add a guest to your customer list"}
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="customer-form" loading={save.isPending}>
            {customer ? "Save changes" : "Create customer"}
          </Button>
        </>
      }
    >
      <form id="customer-form" onSubmit={handleSubmit((v) => save.mutate(v))} className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" required error={errors.name?.message} className="sm:col-span-2">
          {(id) => <Input id={id} autoFocus placeholder="Olivia Bennett" {...register("name")} invalid={!!errors.name} />}
        </Field>
        <Field label="Phone" error={errors.phone?.message}>
          {(id) => <Input id={id} type="tel" placeholder="+1 503 555 0123" icon={<Phone />} {...register("phone")} invalid={!!errors.phone} />}
        </Field>
        <Field label="Email" error={errors.email?.message}>
          {(id) => <Input id={id} type="email" placeholder="olivia@example.com" icon={<Mail />} {...register("email")} invalid={!!errors.email} />}
        </Field>
        <Field label="Address" error={errors.address?.message} className="sm:col-span-2">
          {(id) => <Input id={id} placeholder="12 Elm St, Portland" {...register("address")} invalid={!!errors.address} />}
        </Field>
        <Field label="Notes" error={errors.notes?.message} className="sm:col-span-2" hint="Allergies, preferences, special occasions…">
          {(id) => <Textarea id={id} rows={3} {...register("notes")} invalid={!!errors.notes} />}
        </Field>
        {customer && canEditPoints && (
          <Field label="Loyalty points" error={errors.loyaltyPoints?.message} hint="Manually adjust the balance (managers only)">
            {(id) => <Input id={id} type="number" min={0} step={1} icon={<Star />} {...register("loyaltyPoints")} invalid={!!errors.loyaltyPoints} />}
          </Field>
        )}
      </form>
    </Modal>
  );
}
