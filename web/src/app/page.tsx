"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  CalendarCheck,
  ChefHat,
  Flame,
  Leaf,
  Quote,
  Sparkles,
  Star,
  UtensilsCrossed,
  Clock,
  Award,
} from "lucide-react";
import { PublicShell } from "@/components/public/public-shell";
import { Badge, Button, Card, CountUp, Skeleton, SmartImage } from "@/components/ui";
import { useMenuItems, useSettings, useMoney, DEFAULT_SETTINGS } from "@/lib/queries";

const TESTIMONIALS = [
  {
    name: "Tanvir Ahmed",
    role: "Mirpur 10 Regular",
    rating: 5,
    quote: "Best spicy chicken wings and creamy chicken pasta around Mirpur 10. Super fresh, great portion sizes, and friendly staff!",
  },
  {
    name: "Nusrat Jahan",
    role: "Foodie & Guest",
    rating: 5,
    quote: "Clean, cozy interior for hanging out with friends. Their crispy burgers and fresh juices hit the spot every single time.",
  },
  {
    name: "Rafiqul Islam",
    role: "Family Diner",
    rating: 5,
    quote: "Fast service, pocket-friendly prices, and consistently delicious food. Easily our go-to casual dining spot in Block-C.",
  },
];

const STATS = [
  { label: "Signature Dishes", value: 40, suffix: "+", icon: UtensilsCrossed },
  { label: "Happy Guests Monthly", value: 4800, suffix: "+", icon: Sparkles },
  { label: "Average Rating", value: 4.9, suffix: "★", digits: 1, icon: Star },
  { label: "Years of Craft", value: 12, suffix: "", icon: Award },
];

export default function HomePage() {
  const { data: settingsData } = useSettings();
  const settings = settingsData ?? DEFAULT_SETTINGS;
  const money = useMoney();
  const { data: featured, isLoading } = useMenuItems({ featured: true, available: true });
  const { data: fallbackItems } = useMenuItems({ available: true });

  const dishes = (featured && featured.length > 0 ? featured : fallbackItems ?? []).slice(0, 6);
  const heroDishes = dishes.slice(0, 3);

  return (
    <PublicShell>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-border/60">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-40 right-0 h-[520px] w-[520px] rounded-full bg-orange-500/15 blur-3xl dark:bg-orange-500/10"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-32 -left-24 h-[420px] w-[420px] rounded-full bg-amber-500/15 blur-3xl dark:bg-amber-500/10"
        />

        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:py-24 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-6 lg:col-span-6"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary-soft px-3.5 py-1.5 text-xs font-bold text-primary">
              <Flame className="h-3.5 w-3.5" /> Mirpur 10, Dhaka · Fast Food, Pasta & Juice Bar
            </div>
            <h1 className="text-4xl leading-[1.08] font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
              Sizzling flavor,{" "}
              <span className="bg-brand-gradient bg-clip-text text-transparent">served fresh daily.</span>
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-muted sm:text-lg">
              {settings.tagline ?? "Crispy spicy chicken, creamy pasta, burgers & fresh juice bar in Mirpur 10."} Enjoy freshly prepared comfort food, cold shakes, and warm hospitality at{" "}
              <span className="font-semibold text-text">{settings.restaurantName}</span>.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link href="/reservation">
                <Button size="lg">
                  <CalendarCheck className="h-5 w-5" /> Reserve a Table
                </Button>
              </Link>
              <Link href="/menu">
                <Button variant="outline" size="lg">
                  Explore Menu <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
            <div className="flex flex-wrap items-center gap-6 pt-2 text-xs text-muted">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Clock className="h-4 w-4 text-primary" /> Open Daily 11:00 AM – 11:30 PM
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium">
                <ChefHat className="h-4 w-4 text-primary" /> House #08, Road #06, Block-C, Mirpur 10
              </span>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            className="grid grid-cols-2 gap-4 lg:col-span-6"
          >
            {isLoading ? (
              <>
                <Skeleton className="col-span-2 h-60 rounded-2xl" />
                <Skeleton className="h-44 rounded-2xl" />
                <Skeleton className="h-44 rounded-2xl" />
              </>
            ) : heroDishes.length > 0 ? (
              heroDishes.map((dish, idx) => (
                <Link
                  key={dish.id}
                  href="/menu"
                  className={idx === 0 ? "group relative col-span-2 h-64 overflow-hidden rounded-2xl border border-border/70 bg-surface shadow-card" : "group relative h-44 overflow-hidden rounded-2xl border border-border/70 bg-surface shadow-card"}
                >
                  <SmartImage
                    src={dish.image}
                    alt={dish.name}
                    priority={idx === 0}
                    sizes={idx === 0 ? "(max-width: 1024px) 100vw, 50vw" : "(max-width: 1024px) 50vw, 25vw"}
                    className="transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-4 text-white">
                    <div className="min-w-0">
                      {dish.category && (
                        <span className="mb-1 inline-block rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-sm">
                          {dish.category.icon} {dish.category.name}
                        </span>
                      )}
                      <p className="truncate text-base font-bold">{dish.name}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-brand-gradient px-3 py-1 text-xs font-extrabold tabular shadow-glow">
                      {money(dish.price)}
                    </span>
                  </div>
                </Link>
              ))
            ) : (
              <Card className="col-span-2 flex h-72 flex-col items-center justify-center bg-brand-gradient p-8 text-center text-white">
                <Flame className="mb-3 h-12 w-12" />
                <p className="text-2xl font-extrabold">{settings.restaurantName}</p>
                <p className="mt-1 text-sm text-white/85">Crafted fresh every service</p>
              </Card>
            )}
          </motion.div>
        </div>
      </section>

      {/* Stats */}
      <section className="border-b border-border/60 bg-surface/60">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-4 px-4 py-10 sm:px-6 lg:grid-cols-4 lg:px-8">
          {STATS.map((s, i) => {
            const Icon = s.icon;
            return (
              <motion.div
                key={s.label}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ delay: i * 0.06, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              >
                <Card className="flex items-center gap-4 p-4 sm:p-5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-2xl font-extrabold tracking-tight">
                      <CountUp
                        value={s.value}
                        format={(n) => `${s.digits ? n.toFixed(s.digits) : Math.round(n).toLocaleString()}${s.suffix}`}
                      />
                    </p>
                    <p className="truncate text-xs font-medium text-muted">{s.label}</p>
                  </div>
                </Card>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Featured Menu */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-20 lg:px-8">
        <div className="mb-10 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <Badge tone="primary" className="mb-2">
              Chef&apos;s Selection
            </Badge>
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Featured from the Kitchen</h2>
            <p className="mt-1.5 text-sm text-muted sm:text-base">
              Our most-loved plates, cooked to order with locally sourced produce.
            </p>
          </div>
          <Link href="/menu">
            <Button variant="outline">
              View Full Menu <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>

        {isLoading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Card key={i} className="overflow-hidden">
                <Skeleton className="h-48 w-full rounded-none" />
                <div className="space-y-2 p-5">
                  <Skeleton className="h-5 w-2/3" />
                  <Skeleton className="h-4 w-full" />
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {dishes.map((item, idx) => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ delay: idx * 0.05, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              >
                <Card hover className="group flex h-full flex-col overflow-hidden">
                  <div className="relative h-52 w-full overflow-hidden">
                    <SmartImage
                      src={item.image}
                      alt={item.name}
                      className="transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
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
                      <h3 className="text-base font-bold tracking-tight">{item.name}</h3>
                      <span className="shrink-0 text-base font-extrabold text-primary tabular">{money(item.price)}</span>
                    </div>
                    {item.description && (
                      <p className="mt-1.5 line-clamp-2 flex-1 text-sm text-muted">{item.description}</p>
                    )}
                    <div className="mt-4 flex items-center justify-between text-xs text-muted">
                      <span>{item.category ? `${item.category.icon ?? ""} ${item.category.name}` : "Kitchen"}</span>
                      <span>~{item.preparationTime} min</span>
                    </div>
                  </div>
                </Card>
              </motion.div>
            ))}
          </div>
        )}
      </section>

      {/* About */}
      <section className="border-y border-border/60 bg-surface">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:py-20 lg:px-8">
          <div className="space-y-5">
            <Badge tone="primary">Our Story · Mirpur 10</Badge>
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              Neighborhood favorites, cooked hot and served with heart.
            </h2>
            <p className="text-sm leading-relaxed text-muted sm:text-base">
              Located in the heart of Mirpur 10 (Block-C, Dhaka), {settings.restaurantName} brings together bold spicy
              chicken, crispy wings, creamy pasta, loaded burgers, and a refreshing juice bar — all in a clean,
              welcoming space built for friends, families, and quick bites.
            </p>
            <div className="grid grid-cols-2 gap-4 pt-2">
              <div className="rounded-2xl border border-border bg-bg p-4">
                <p className="text-sm font-bold">Freshly Fried & Sauced</p>
                <p className="mt-1 text-xs text-muted">Signature spicy chicken, wings, burgers & creamy pasta made to order.</p>
              </div>
              <div className="rounded-2xl border border-border bg-bg p-4">
                <p className="text-sm font-bold">Fresh Juice Bar</p>
                <p className="mt-1 text-xs text-muted">Chilled seasonal juices, shakes & cold coffee blended fresh.</p>
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-1">
            {TESTIMONIALS.map((t, i) => (
              <motion.div
                key={t.name}
                initial={{ opacity: 0, x: 14 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ delay: i * 0.08, duration: 0.35 }}
              >
                <Card className="p-5">
                  <div className="mb-2 flex items-center justify-between">
                    <div className="flex gap-0.5 text-amber-400">
                      {Array.from({ length: t.rating }).map((_, j) => (
                        <Star key={j} className="h-3.5 w-3.5 fill-current" />
                      ))}
                    </div>
                    <Quote className="h-4 w-4 text-primary/40" />
                  </div>
                  <p className="text-sm leading-relaxed text-text">“{t.quote}”</p>
                  <p className="mt-3 text-xs font-semibold text-muted">
                    {t.name} · <span className="font-normal">{t.role}</span>
                  </p>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Reservation CTA */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-20 lg:px-8">
        <div className="relative overflow-hidden rounded-[24px] bg-brand-gradient px-6 py-12 text-center text-white shadow-glow sm:px-12 sm:py-16">
          <div className="mx-auto max-w-2xl space-y-5">
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Ready for dinner tonight?</h2>
            <p className="text-sm text-white/90 sm:text-base">
              Book your table in seconds — instant request confirmation for intimate dinners, terrace lunches, or group
              celebrations.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link href="/reservation">
                <Button size="lg" variant="secondary" className="bg-white text-slate-900 hover:bg-white/90">
                  <CalendarCheck className="h-5 w-5" /> Book a Table Now
                </Button>
              </Link>
              <Link href="/menu">
                <Button size="lg" variant="ghost" className="border border-white/30 text-white hover:bg-white/10">
                  Browse Menu
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
