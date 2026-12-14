"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Check, LayoutGrid, Pencil, Plus, Trash2 } from "lucide-react";
import axios from "axios";
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  ImageUpload,
  Input,
  Label,
  Modal,
  Skeleton,
  Switch,
  Badge,
} from "@/components/ui";
import { api, getErrorMessage } from "@/lib/api";
import { useCategories } from "@/lib/queries";
import { cn } from "@/lib/utils";
import type { Category } from "@/lib/types";

export const FOOD_EMOJIS = ["🍔", "🍕", "🍣", "🍜", "🥗", "🌮", "🍝", "🥩", "🍗", "🍤", "🍰", "🍨", "☕", "🍹", "🍺", "🥐"];
export const PRESET_COLORS = ["#F97316", "#EF4444", "#F59E0B", "#10B981", "#06B6D4", "#3B82F6", "#8B5CF6", "#EC4899", "#64748B", "#84CC16"];

const schema = z.object({
  name: z.string().trim().min(1, "Name is required").max(60),
  icon: z.string().max(40).optional(),
  color: z
    .string()
    .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, "Use a hex color like #F97316")
    .or(z.literal("")),
  image: z.string().nullable(),
  sortOrder: z.coerce.number().int("Whole number"),
  isActive: z.boolean(),
});

type FormIn = z.input<typeof schema>;

const emptyValues: FormIn = { name: "", icon: "🍽️", color: "#F97316", image: null, sortOrder: 0, isActive: true };

export function CategoriesManager({ canManage }: { canManage: boolean }) {
  const qc = useQueryClient();
  const { data: categories, isLoading } = useCategories(true);
  const [editing, setEditing] = useState<Category | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [toDelete, setToDelete] = useState<Category | null>(null);

  const sorted = useMemo(
    () => [...(categories ?? [])].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)),
    [categories],
  );

  const toggle = useMutation({
    mutationFn: async (c: Category) => (await api.patch<Category>(`/categories/${c.id}`, { isActive: !c.isActive })).data,
    onSuccess: (c) => {
      toast.success(`${c.name} ${c.isActive ? "activated" : "hidden"}`);
      qc.invalidateQueries({ queryKey: ["categories"] });
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const remove = useMutation({
    mutationFn: async (c: Category) => api.delete(`/categories/${c.id}`),
    onSuccess: () => {
      toast.success("Category deleted");
      setToDelete(null);
      qc.invalidateQueries({ queryKey: ["categories"] });
    },
    onError: (e) => {
      if (axios.isAxiosError(e) && e.response?.status === 409) {
        toast.error(getErrorMessage(e, "This category still has menu items. Move or delete them first."));
      } else toast.error(getErrorMessage(e));
    },
  });

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (c: Category) => {
    setEditing(c);
    setFormOpen(true);
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {sorted.length} categor{sorted.length === 1 ? "y" : "ies"} · {sorted.filter((c) => c.isActive).length} active
        </p>
        {canManage && (
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" /> New category
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-40 rounded-[16px]" />
          ))}
        </div>
      ) : sorted.length === 0 ? (
        <Card>
          <EmptyState
            icon={LayoutGrid}
            title="No categories yet"
            description="Categories group your dishes on the POS and menu."
            action={
              canManage && (
                <Button onClick={openCreate}>
                  <Plus className="h-4 w-4" /> Create category
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <motion.div layout className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          <AnimatePresence initial>
            {sorted.map((c, i) => {
              const color = c.color || "#F97316";
              return (
                <motion.div
                  key={c.id}
                  layout
                  initial={{ opacity: 0, y: 12, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ delay: Math.min(i, 12) * 0.04, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                >
                  <Card hover className={cn("group relative overflow-hidden p-5", !c.isActive && "opacity-70")}>
                    <div className="absolute -top-12 -right-12 h-32 w-32 rounded-full opacity-15 blur-xl" style={{ background: color }} />
                    <div className="relative flex items-start justify-between gap-3">
                      <div
                        className="flex h-14 w-14 items-center justify-center rounded-2xl text-3xl shadow-sm"
                        style={{ background: `${color}22`, boxShadow: `inset 0 0 0 1px ${color}33` }}
                      >
                        <span aria-hidden>{c.icon || "🍽️"}</span>
                      </div>
                      <Switch
                        checked={c.isActive}
                        disabled={!canManage || toggle.isPending}
                        onChange={() => toggle.mutate(c)}
                        label={`${c.name} active`}
                      />
                    </div>
                    <div className="relative mt-4">
                      <h3 className="truncate text-base font-bold tracking-tight">{c.name}</h3>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                        <span className="tabular font-semibold text-text">{c._count?.items ?? 0}</span> items
                        <span aria-hidden>·</span>
                        <span>Order #{c.sortOrder}</span>
                        {!c.isActive && <Badge tone="slate">Hidden</Badge>}
                      </div>
                    </div>
                    {canManage && (
                      <div className="relative mt-4 flex gap-2 border-t border-border/70 pt-3">
                        <Button size="sm" variant="secondary" className="flex-1" onClick={() => openEdit(c)}>
                          <Pencil className="h-3.5 w-3.5" /> Edit
                        </Button>
                        <Button size="icon-sm" variant="ghost" aria-label={`Delete ${c.name}`} className="text-danger hover:bg-red-500/10" onClick={() => setToDelete(c)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                  </Card>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </motion.div>
      )}

      {canManage && <CategoryFormModal open={formOpen} category={editing} onClose={() => setFormOpen(false)} nextSort={sorted.length} />}

      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={() => toDelete && remove.mutate(toDelete)}
        loading={remove.isPending}
        title="Delete category?"
        description={
          toDelete && (toDelete._count?.items ?? 0) > 0
            ? `"${toDelete.name}" still has ${toDelete._count?.items} items. Move or delete them before deleting the category.`
            : `"${toDelete?.name}" will be permanently removed.`
        }
        confirmLabel="Delete"
      />
    </div>
  );
}

function CategoryFormModal({ open, category, onClose, nextSort }: { open: boolean; category: Category | null; onClose: () => void; nextSort: number }) {
  const qc = useQueryClient();
  const {
    register,
    handleSubmit,
    reset,
    control,
    watch,
    setValue,
    formState: { errors },
  } = useForm({ resolver: zodResolver(schema), defaultValues: emptyValues });

  useEffect(() => {
    if (!open) return;
    reset(
      category
        ? {
            name: category.name,
            icon: category.icon ?? "",
            color: category.color ?? "",
            image: category.image,
            sortOrder: category.sortOrder,
            isActive: category.isActive,
          }
        : { ...emptyValues, sortOrder: nextSort },
    );
  }, [open, category, reset, nextSort]);

  const save = useMutation({
    mutationFn: async (v: z.output<typeof schema>) => {
      const body = {
        name: v.name,
        icon: v.icon?.trim() || null,
        color: v.color || null,
        image: v.image,
        sortOrder: v.sortOrder,
        isActive: v.isActive,
      };
      return category ? (await api.patch<Category>(`/categories/${category.id}`, body)).data : (await api.post<Category>("/categories", body)).data;
    },
    onSuccess: (c) => {
      toast.success(category ? `${c.name} updated` : `${c.name} created`);
      qc.invalidateQueries({ queryKey: ["categories"] });
      qc.invalidateQueries({ queryKey: ["menu-items"] });
      onClose();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const icon = watch("icon");
  const color = watch("color");
  const name = watch("name");
  const previewColor = color && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(color) ? color : "#F97316";

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={category ? "Edit category" : "New category"}
      description="Shown as a filter on the POS and the menu."
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="category-form" loading={save.isPending}>
            {category ? "Save changes" : "Create category"}
          </Button>
        </>
      }
    >
      <form id="category-form" onSubmit={handleSubmit((v) => save.mutate(v))} className="grid gap-5">
        <div className="flex items-center gap-4 rounded-2xl border border-border bg-surface-2/50 p-4">
          <motion.div
            key={`${icon}-${previewColor}`}
            initial={{ scale: 0.85, rotate: -6 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 18 }}
            className="flex h-16 w-16 items-center justify-center rounded-2xl text-4xl"
            style={{ background: `${previewColor}22`, boxShadow: `inset 0 0 0 1px ${previewColor}44` }}
          >
            <span aria-hidden>{icon || "🍽️"}</span>
          </motion.div>
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-wide text-muted uppercase">Preview</p>
            <p className="truncate text-lg font-bold">{name || "Category name"}</p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" error={errors.name?.message} required>
            {(id) => <Input id={id} placeholder="e.g. Burgers" {...register("name")} invalid={!!errors.name} />}
          </Field>
          <Field label="Sort order" error={errors.sortOrder?.message} hint="Lower numbers appear first">
            {(id) => <Input id={id} type="number" step={1} className="tabular" {...register("sortOrder")} invalid={!!errors.sortOrder} />}
          </Field>
        </div>

        <div>
          <Field label="Icon (emoji)" error={errors.icon?.message}>
            {(id) => <Input id={id} placeholder="🍔" maxLength={40} {...register("icon")} className="text-lg" />}
          </Field>
          <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Quick emoji picker">
            {FOOD_EMOJIS.map((e) => (
              <button
                key={e}
                type="button"
                aria-label={`Use ${e}`}
                onClick={() => setValue("icon", e, { shouldDirty: true })}
                className={cn(
                  "flex h-9 w-9 items-center justify-center rounded-lg border text-lg transition-[transform,background-color] hover:scale-110 active:scale-95",
                  icon === e ? "border-primary bg-primary-soft" : "border-border bg-surface hover:bg-surface-2",
                )}
              >
                {e}
              </button>
            ))}
          </div>
        </div>

        <div>
          <Label>Color</Label>
          <div className="flex flex-wrap items-center gap-2">
            {PRESET_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Color ${c}`}
                onClick={() => setValue("color", c, { shouldDirty: true, shouldValidate: true })}
                className="relative flex h-8 w-8 items-center justify-center rounded-full ring-offset-2 ring-offset-surface transition-transform hover:scale-110"
                style={{ background: c, boxShadow: color?.toLowerCase() === c.toLowerCase() ? `0 0 0 2px var(--surface, #fff), 0 0 0 4px ${c}` : undefined }}
              >
                {color?.toLowerCase() === c.toLowerCase() && <Check className="h-4 w-4 text-white" />}
              </button>
            ))}
            <label className="relative flex h-8 w-8 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-dashed border-border" title="Custom color">
              <input
                type="color"
                aria-label="Custom color"
                value={/^#[0-9a-fA-F]{6}$/.test(color ?? "") ? color : "#F97316"}
                onChange={(e) => setValue("color", e.target.value.toUpperCase(), { shouldDirty: true, shouldValidate: true })}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
              <span className="h-4 w-4 rounded-full bg-[conic-gradient(red,yellow,lime,aqua,blue,magenta,red)]" aria-hidden />
            </label>
            <div className="w-28">
              <Input aria-label="Hex color" placeholder="#F97316" {...register("color")} invalid={!!errors.color} className="h-8 font-mono text-xs uppercase" />
            </div>
          </div>
          {errors.color?.message && <p className="mt-1 text-xs font-medium text-danger">{errors.color.message}</p>}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label>Cover image</Label>
            <Controller control={control} name="image" render={({ field }) => <ImageUpload value={field.value} onChange={field.onChange} aspect="aspect-[16/10]" />} />
          </div>
          <div className="flex flex-col justify-start gap-3">
            <Controller
              control={control}
              name="isActive"
              render={({ field }) => (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-border p-3">
                  <div>
                    <p className="text-sm font-semibold">Active</p>
                    <p className="text-xs text-muted">Hidden categories don’t show on the POS.</p>
                  </div>
                  <Switch checked={field.value} onChange={field.onChange} label="Active" />
                </div>
              )}
            />
          </div>
        </div>
      </form>
    </Modal>
  );
}
