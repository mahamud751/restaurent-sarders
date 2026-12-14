"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { format, startOfDay, endOfDay } from "date-fns";
import { Wallet, Plus, Pencil, Trash2, RotateCcw } from "lucide-react";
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
  Pagination,
  Select,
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
import { fromDateInput, toDateInput } from "@/lib/utils";
import type { Expense, Paginated } from "@/lib/types";

const schema = z.object({
  title: z.string().trim().min(2, "Title is required"),
  category: z.string().trim().min(1, "Category is required"),
  amount: z.coerce.number().positive("Amount must be positive"),
  date: z.string().min(1, "Date is required"),
  note: z.string().max(400).optional(),
});

const DEFAULT_CATEGORIES = ["Ingredients", "Utilities", "Payroll", "Rent", "Maintenance", "Marketing", "Supplies", "Other"];

export default function ExpensesPage() {
  const money = useMoney();
  const qc = useQueryClient();

  const [page, setPage] = useState(1);
  const [category, setCategory] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [deleting, setDeleting] = useState<Expense | null>(null);

  const params = cleanParams({
    page,
    limit: 20,
    category: category || undefined,
    from: from ? startOfDay(fromDateInput(from)).toISOString() : undefined,
    to: to ? endOfDay(fromDateInput(to)).toISOString() : undefined,
  });

  const { data, isLoading } = useQuery({
    queryKey: ["expenses", params],
    queryFn: async () => (await api.get<Paginated<Expense>>("/expenses", { params })).data,
    placeholderData: keepPreviousData,
  });

  const { data: apiCategories = [] } = useQuery({
    queryKey: ["expenses", "categories"],
    queryFn: async () => (await api.get<string[]>("/expenses/categories")).data,
  });

  const allCategories = useMemo(
    () => Array.from(new Set([...DEFAULT_CATEGORIES, ...apiCategories])).sort(),
    [apiCategories],
  );

  const pageTotal = useMemo(() => (data?.data ?? []).reduce((s, e) => s + Number(e.amount), 0), [data]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { title: "", category: "Ingredients", amount: 0, date: toDateInput(new Date()), note: "" },
  });

  useEffect(() => {
    if (formOpen) {
      if (editing) {
        reset({
          title: editing.title,
          category: editing.category,
          amount: editing.amount,
          date: toDateInput(new Date(editing.date)),
          note: editing.note ?? "",
        });
      } else {
        reset({ title: "", category: "Ingredients", amount: 0, date: toDateInput(new Date()), note: "" });
      }
    }
  }, [formOpen, editing, reset]);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["expenses"] });
    qc.invalidateQueries({ queryKey: ["reports"] });
  };

  const save = useMutation({
    mutationFn: async (v: z.infer<typeof schema>) => {
      const payload = {
        title: v.title,
        category: v.category,
        amount: v.amount,
        date: fromDateInput(v.date).toISOString(),
        note: v.note || undefined,
      };
      if (editing) return (await api.patch<Expense>(`/expenses/${editing.id}`, payload)).data;
      return (await api.post<Expense>("/expenses", payload)).data;
    },
    onSuccess: () => {
      toast.success(editing ? "Expense updated" : "Expense logged");
      setFormOpen(false);
      setEditing(null);
      invalidate();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => api.delete(`/expenses/${id}`),
    onSuccess: () => {
      toast.success("Expense deleted");
      setDeleting(null);
      invalidate();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const hasFilters = !!(category || from || to);

  return (
    <PageContainer>
      <PageHeader
        title="Expenses"
        description="Record operating costs, supplier invoices, and utilities for accurate profit reporting."
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> Log Expense
          </Button>
        }
      />

      <div className="mb-5 grid gap-4 lg:grid-cols-12">
        <Card className="flex flex-wrap items-center gap-3 p-4 lg:col-span-9">
          <div className="w-44">
            <Select
              aria-label="Category filter"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Categories</option>
              {allCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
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
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setCategory("");
                setFrom("");
                setTo("");
                setPage(1);
              }}
            >
              <RotateCcw className="h-4 w-4" /> Clear
            </Button>
          )}
        </Card>

        <Card className="flex items-center justify-between p-4 lg:col-span-3">
          <div>
            <p className="text-xs font-medium text-muted">Shown Total</p>
            <p className="mt-0.5 text-2xl font-extrabold text-danger tabular">{money(pageTotal)}</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-500/12 text-danger">
            <Wallet className="h-5 w-5" />
          </div>
        </Card>
      </div>

      <Card className="overflow-hidden">
        {isLoading ? (
          <TableSkeleton rows={6} cols={6} />
        ) : !data?.data.length ? (
          <EmptyState
            icon={Wallet}
            title="No expenses recorded"
            description="Log your first expense to track profitability."
            action={
              <Button
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="h-4 w-4" /> Log Expense
              </Button>
            }
          />
        ) : (
          <>
            <Table>
              <THead>
                <tr>
                  <Th>Title</Th>
                  <Th>Category</Th>
                  <Th>Date</Th>
                  <Th>Logged By</Th>
                  <Th className="text-right">Amount</Th>
                  <Th className="text-right">Actions</Th>
                </tr>
              </THead>
              <tbody>
                {data.data.map((e, idx) => (
                  <Tr key={e.id} index={idx}>
                    <Td>
                      <p className="font-bold">{e.title}</p>
                      {e.note && <p className="max-w-xs truncate text-xs text-muted">{e.note}</p>}
                    </Td>
                    <Td>
                      <Badge tone="slate">{e.category}</Badge>
                    </Td>
                    <Td className="whitespace-nowrap text-xs text-muted">
                      {format(new Date(e.date), "dd MMM yyyy")}
                    </Td>
                    <Td className="text-xs text-muted">{e.user?.name ?? "—"}</Td>
                    <Td className="text-right font-extrabold text-danger tabular">{money(e.amount)}</Td>
                    <Td className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label="Edit"
                          onClick={() => {
                            setEditing(e);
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
                          onClick={() => setDeleting(e)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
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

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? "Edit Expense" : "Log Expense"}
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="exp-form" loading={save.isPending}>
              {editing ? "Save Changes" : "Save Expense"}
            </Button>
          </>
        }
      >
        <form id="exp-form" onSubmit={handleSubmit((v) => save.mutate(v))} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Title" required error={errors.title?.message}>
              {(id) => <Input id={id} placeholder="Weekly produce delivery" {...register("title")} />}
            </Field>
            <Field label="Category" required error={errors.category?.message}>
              {(id) => (
                <Select id={id} {...register("category")}>
                  {allCategories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Amount" required error={errors.amount?.message}>
              {(id) => <Input id={id} type="number" step="0.01" {...register("amount")} />}
            </Field>
            <Field label="Date" required error={errors.date?.message}>
              {(id) => <Input id={id} type="date" {...register("date")} />}
            </Field>
          </div>
          <Field label="Note">
            {(id) => <Textarea id={id} placeholder="Invoice reference or details…" {...register("note")} />}
          </Field>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
        loading={remove.isPending}
        title={`Delete expense "${deleting?.title}"?`}
        description="This will remove the expense from financial reports."
        confirmLabel="Delete"
      />
    </PageContainer>
  );
}
