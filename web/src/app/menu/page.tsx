"use client";

import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, Leaf, Flame, Clock, UtensilsCrossed, Sparkles } from "lucide-react";
import { PublicShell } from "@/components/public/public-shell";
import { Badge, Card, Chips, EmptyState, Input, Skeleton, SmartImage, Button } from "@/components/ui";
import { useCategories, useMenuItems, useMoney } from "@/lib/queries";
import { useDebounce } from "@/lib/hooks";

export default function PublicMenuPage() {
  const money = useMoney();
  const [categoryId, setCategoryId] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [vegOnly, setVegOnly] = useState(false);
  const [spicyOnly, setSpicyOnly] = useState(false);
  const debounced = useDebounce(search, 200);

  const { data: categories = [], isLoading: catLoading } = useCategories(false);
  const { data: items = [], isLoading: itemsLoading } = useMenuItems({
    categoryId: categoryId === "ALL" ? undefined : categoryId,
    search: debounced || undefined,
    available: true,
  });

  const filtered = useMemo(
    () =>
      items.filter((it) => {
        if (vegOnly && !it.isVeg) return false;
        if (spicyOnly && !it.isSpicy) return false;
        return true;
      }),
    [items, vegOnly, spicyOnly],
  );

  const chipItems = useMemo(
    () => [
      { value: "ALL", label: "All Dishes", icon: "🍽️" },
      ...categories.map((c) => ({ value: c.id, label: c.name, icon: c.icon ?? undefined })),
    ],
    [categories],
  );

  return (
    <PublicShell>
      <section className="border-b border-border/60 bg-surface/60">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <Badge tone="primary" className="mb-2">
              Fresh Daily
            </Badge>
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Our Menu</h1>
            <p className="mt-2 text-sm text-muted sm:text-base">
              Explore seasonal starters, wood-fired mains, handcrafted sides, and desserts.
            </p>
          </div>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex-1 sm:max-w-md">
              <Input
                icon={<Search />}
                placeholder="Search dishes, ingredients…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant={vegOnly ? "success" : "outline"}
                onClick={() => setVegOnly((v) => !v)}
              >
                <Leaf className="h-4 w-4" /> Vegetarian
              </Button>
              <Button
                size="sm"
                variant={spicyOnly ? "danger" : "outline"}
                onClick={() => setSpicyOnly((v) => !v)}
              >
                <Flame className="h-4 w-4" /> Spicy
              </Button>
            </div>
          </div>

          <div className="mt-5">
            {catLoading ? (
              <div className="flex gap-2">
                {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="h-10 w-28 rounded-full" />
                ))}
              </div>
            ) : (
              <Chips value={categoryId} onChange={setCategoryId} items={chipItems} />
            )}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        {itemsLoading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 9 }).map((_, i) => (
              <Card key={i} className="overflow-hidden">
                <Skeleton className="h-48 w-full rounded-none" />
                <div className="space-y-2 p-5">
                  <Skeleton className="h-5 w-2/3" />
                  <Skeleton className="h-4 w-full" />
                </div>
              </Card>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={UtensilsCrossed}
            title="No matching dishes"
            description="Try clearing your search or dietary filters to see more of our menu."
            action={
              <Button
                variant="outline"
                onClick={() => {
                  setCategoryId("ALL");
                  setSearch("");
                  setVegOnly(false);
                  setSpicyOnly(false);
                }}
              >
                Reset Filters
              </Button>
            }
          />
        ) : (
          <motion.div layout className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            <AnimatePresence mode="popLayout">
              {filtered.map((item, idx) => (
                <motion.div
                  key={item.id}
                  layout
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ delay: Math.min(idx, 12) * 0.03, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                >
                  <Card hover className="group flex h-full flex-col overflow-hidden">
                    <div className="relative h-48 w-full overflow-hidden">
                      <SmartImage
                        src={item.image}
                        alt={item.name}
                        className="transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                        {item.isFeatured && (
                          <Badge tone="primary" className="bg-surface/90 backdrop-blur-sm">
                            <Sparkles className="h-3 w-3" /> Popular
                          </Badge>
                        )}
                        {item.isVeg && (
                          <Badge tone="emerald" className="bg-surface/90 backdrop-blur-sm">
                            <Leaf className="h-3 w-3" /> Veg
                          </Badge>
                        )}
                        {item.isSpicy && (
                          <Badge tone="red" className="bg-surface/90 backdrop-blur-sm">
                            <Flame className="h-3 w-3" /> Spicy
                          </Badge>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col p-5">
                      <div className="flex items-start justify-between gap-3">
                        <h2 className="text-base font-bold tracking-tight">{item.name}</h2>
                        <span className="shrink-0 text-base font-extrabold text-primary tabular">
                          {money(item.price)}
                        </span>
                      </div>
                      {item.description && (
                        <p className="mt-1.5 line-clamp-2 flex-1 text-sm text-muted">{item.description}</p>
                      )}
                      {item.addons.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {item.addons.slice(0, 3).map((a) => (
                            <span
                              key={a.id}
                              className="rounded-full bg-surface-2 px-2.5 py-0.5 text-[11px] font-medium text-muted"
                            >
                              + {a.name} ({money(a.price)})
                            </span>
                          ))}
                          {item.addons.length > 3 && (
                            <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-[11px] font-medium text-muted">
                              +{item.addons.length - 3} more
                            </span>
                          )}
                        </div>
                      )}
                      <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3 text-xs text-muted">
                        <span>{item.category ? `${item.category.icon ?? ""} ${item.category.name}` : "Kitchen"}</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" /> {item.preparationTime} min
                        </span>
                      </div>
                    </div>
                  </Card>
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
        )}
      </section>
    </PublicShell>
  );
}
