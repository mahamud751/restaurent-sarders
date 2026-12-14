"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, Search, Pencil, Trash2, Leaf, Flame, Sparkles, UtensilsCrossed, X } from "lucide-react";
import { toast } from "sonner";
import {
  Badge,
  Button,
  Card,
  Chips,
  ConfirmDialog,
  EmptyState,
  Field,
  ImageUpload,
  Input,
  Modal,
  Select,
  Skeleton,
  SmartImage,
  Switch,
  Textarea,
} from "@/components/ui";
import { api, getErrorMessage } from "@/lib/api";
import { useCategories, useMenuItems, useMoney } from "@/lib/queries";
import { useDebounce } from "@/lib/hooks";
import type { MenuItem } from "@/lib/types";

const schema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  description: z.string().trim().optional(),
  price: z.coerce.number().min(0, "Invalid price"),
  cost: z.coerce.number().min(0).default(0),
  categoryId: z.string().min(1, "Category is required"),
  sku: z.string().trim().optional(),
  image: z.string().nullable().optional(),
  preparationTime: z.coerce.number().int().min(1).default(15),
  isAvailable: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
  isVeg: z.boolean().default(false),
  isSpicy: z.boolean().default(false),
  addons: z.array(z.object({ name: z.string().trim().min(1, "Addon name required"), price: z.coerce.number().min(0) })).default([]),
});

export function MenuItemsManager({ canManage }: { canManage: boolean }) {
  const money = useMoney();
  const qc = useQueryClient();

  const [categoryId, setCategoryId] = useState("ALL");
  const [search, setSearch] = useState("");
  const debounced = useDebounce(search, 220);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<MenuItem | null>(null);
  const [deleting, setDeleting] = useState<MenuItem | null>(null);

  const { data: categories = [] } = useCategories(true);
  const { data: items = [], isLoading } = useMenuItems({
    categoryId: categoryId === "ALL" ? undefined : categoryId,
    search: debounced || undefined,
  });

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      description: "",
      price: 0,
      cost: 0,
      categoryId: "",
      sku: "",
      image: null as string | null,
      preparationTime: 15,
      isAvailable: true,
      isFeatured: false,
      isVeg: false,
      isSpicy: false,
      addons: [] as { name: string; price: number }[],
    },
  });

  const { fields, append, remove: removeAddon } = useFieldArray({ control, name: "addons" });

  useEffect(() => {
    if (formOpen) {
      if (editing) {
        reset({
          name: editing.name,
          description: editing.description ?? "",
          price: editing.price,
          cost: editing.cost ?? 0,
          categoryId: editing.categoryId,
          sku: editing.sku ?? "",
          image: editing.image ?? null,
          preparationTime: editing.preparationTime ?? 15,
          isAvailable: editing.isAvailable,
          isFeatured: editing.isFeatured,
          isVeg: editing.isVeg,
          isSpicy: editing.isSpicy,
          addons: editing.addons.map((a) => ({ name: a.name, price: a.price })),
        });
      } else {
        reset({
          name: "",
          description: "",
          price: 0,
          cost: 0,
          categoryId: categories[0]?.id ?? "",
          sku: "",
          image: null,
          preparationTime: 15,
          isAvailable: true,
          isFeatured: false,
          isVeg: false,
          isSpicy: false,
          addons: [],
        });
      }
    }
  }, [formOpen, editing, reset, categories]);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["menu-items"] });
    qc.invalidateQueries({ queryKey: ["categories"] });
  };

  const toggleAvailability = useMutation({
    mutationFn: async (item: MenuItem) =>
      (await api.patch<MenuItem>(`/menu-items/${item.id}/availability`, { isAvailable: !item.isAvailable })).data,
    onSuccess: (updated) => {
      toast.success(`${updated.name} marked ${updated.isAvailable ? "available" : "unavailable"}`);
      invalidate();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const save = useMutation({
    mutationFn: async (v: z.infer<typeof schema>) => {
      const payload = {
        ...v,
        description: v.description || null,
        sku: v.sku || null,
        image: v.image || null,
      };
      if (editing) return (await api.patch<MenuItem>(`/menu-items/${editing.id}`, payload)).data;
      return (await api.post<MenuItem>("/menu-items", payload)).data;
    },
    onSuccess: () => {
      toast.success(editing ? "Menu item updated" : "Menu item created");
      setFormOpen(false);
      setEditing(null);
      invalidate();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const del = useMutation({
    mutationFn: async (id: string) => api.delete(`/menu-items/${id}`),
    onSuccess: () => {
      toast.success("Menu item deleted");
      setDeleting(null);
      invalidate();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const chipItems = useMemo(
    () => [
      { value: "ALL", label: "All Categories", icon: "🍽️" },
      ...categories.map((c) => ({ value: c.id, label: c.name, icon: c.icon ?? undefined })),
    ],
    [categories],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="w-full sm:max-w-sm">
          <Input icon={<Search />} placeholder="Search dishes…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        {canManage && (
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> Add Dish
          </Button>
        )}
      </div>

      <Chips value={categoryId} onChange={setCategoryId} items={chipItems} />

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-64 rounded-2xl" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            icon={UtensilsCrossed}
            title="No menu items"
            description="Add dishes to populate your POS terminal and public menu."
            action={
              canManage && (
                <Button
                  onClick={() => {
                    setEditing(null);
                    setFormOpen(true);
                  }}
                >
                  <Plus className="h-4 w-4" /> Add Dish
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((item) => (
            <Card key={item.id} hover className="flex flex-col overflow-hidden">
              <div className="relative h-40 w-full overflow-hidden">
                <SmartImage src={item.image} alt={item.name} />
                <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1">
                  {item.isFeatured && (
                    <Badge tone="primary" className="bg-surface/90">
                      <Sparkles className="h-3 w-3" /> Featured
                    </Badge>
                  )}
                  {item.isVeg && (
                    <Badge tone="emerald" className="bg-surface/90">
                      <Leaf className="h-3 w-3" /> Veg
                    </Badge>
                  )}
                  {item.isSpicy && (
                    <Badge tone="red" className="bg-surface/90">
                      <Flame className="h-3 w-3" /> Spicy
                    </Badge>
                  )}
                </div>
              </div>
              <div className="flex flex-1 flex-col p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate font-bold">{item.name}</h3>
                    <p className="text-xs text-muted">
                      {item.category ? `${item.category.icon ?? ""} ${item.category.name}` : "Uncategorized"}
                    </p>
                  </div>
                  <span className="shrink-0 font-extrabold text-primary tabular">{money(item.price)}</span>
                </div>
                {item.description && <p className="mt-1.5 line-clamp-2 flex-1 text-xs text-muted">{item.description}</p>}
                <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3">
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={item.isAvailable}
                      onChange={() => toggleAvailability.mutate(item)}
                      label={`Toggle ${item.name}`}
                    />
                    <span className="text-xs font-medium text-muted">
                      {item.isAvailable ? "Available" : "86'd"}
                    </span>
                  </div>
                  {canManage && (
                    <div className="flex items-center gap-1">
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
                    </div>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit ${editing.name}` : "New Menu Item"}
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="menu-item-form" loading={save.isPending}>
              {editing ? "Save Changes" : "Create Dish"}
            </Button>
          </>
        }
      >
        <form id="menu-item-form" onSubmit={handleSubmit((v) => save.mutate(v))} className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-3">
            <div>
              <Field label="Photo">
                {() => (
                  <ImageUpload
                    value={watch("image")}
                    onChange={(url) => setValue("image", url)}
                    label="Dish photo"
                    aspect="aspect-square"
                  />
                )}
              </Field>
            </div>
            <div className="grid gap-4 sm:col-span-2 sm:grid-cols-2">
              <Field label="Name" required error={errors.name?.message} className="sm:col-span-2">
                {(id) => <Input id={id} {...register("name")} />}
              </Field>
              <Field label="Category" required error={errors.categoryId?.message}>
                {(id) => (
                  <Select id={id} {...register("categoryId")}>
                    <option value="">Select category…</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.icon ? `${c.icon} ` : ""}
                        {c.name}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="SKU">
                {(id) => <Input id={id} placeholder="BUR-01" {...register("sku")} />}
              </Field>
              <Field label="Price" required error={errors.price?.message}>
                {(id) => <Input id={id} type="number" step="0.01" {...register("price")} />}
              </Field>
              <Field label="Cost" error={errors.cost?.message}>
                {(id) => <Input id={id} type="number" step="0.01" {...register("cost")} />}
              </Field>
              <Field label="Prep Time (min)" error={errors.preparationTime?.message}>
                {(id) => <Input id={id} type="number" min={1} {...register("preparationTime")} />}
              </Field>
            </div>
          </div>

          <Field label="Description">
            {(id) => <Textarea id={id} {...register("description")} />}
          </Field>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(
              [
                ["isAvailable", "Available"],
                ["isFeatured", "Featured"],
                ["isVeg", "Vegetarian"],
                ["isSpicy", "Spicy"],
              ] as const
            ).map(([field, label]) => (
              <div key={field} className="flex items-center justify-between rounded-xl border border-border px-3 py-2">
                <span className="text-xs font-semibold">{label}</span>
                <Switch checked={!!watch(field)} onChange={(v) => setValue(field, v)} label={label} />
              </div>
            ))}
          </div>

          <div className="space-y-2 border-t border-border pt-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold tracking-wider text-muted uppercase">Add-ons / Modifiers</p>
              <Button size="xs" variant="outline" onClick={() => append({ name: "", price: 0 })}>
                <Plus className="h-3.5 w-3.5" /> Add Option
              </Button>
            </div>
            {fields.map((f, idx) => (
              <div key={f.id} className="flex items-center gap-2">
                <Input placeholder="Extra Cheese" {...register(`addons.${idx}.name`)} />
                <Input type="number" step="0.01" placeholder="1.50" className="w-28" {...register(`addons.${idx}.price`)} />
                <Button size="icon-sm" variant="ghost" className="text-danger" onClick={() => removeAddon(idx)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && del.mutate(deleting.id)}
        loading={del.isPending}
        title={`Delete ${deleting?.name}?`}
        description="This permanently removes the dish from the menu."
        confirmLabel="Delete"
      />
    </div>
  );
}
