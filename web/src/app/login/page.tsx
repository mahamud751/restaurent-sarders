"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { motion, AnimatePresence, useAnimationControls } from "framer-motion";
import { toast } from "sonner";
import { ArrowLeft, Delete, Lock, Mail, KeyRound, Grid3x3, Check, Eye, EyeOff } from "lucide-react";
import { api, getErrorMessage } from "@/lib/api";
import { useAuth } from "@/store/auth";
import { canAccess, homeForRole } from "@/lib/roles";
import { useSettings } from "@/lib/queries";
import type { AuthResponse } from "@/lib/types";
import { BrandLogo, Button, Field, Input, Tabs, SmartImage } from "@/components/ui";
import { ThemeToggle } from "@/components/admin/topbar";
import { cn } from "@/lib/utils";

const schema = z.object({
  email: z.email("Enter a valid email"),
  password: z.string().min(1, "Password is required"),
});

function useFinishLogin() {
  const setAuth = useAuth((s) => s.setAuth);
  const router = useRouter();
  const params = useSearchParams();
  return useCallback(
    (res: AuthResponse) => {
      setAuth(res.accessToken, res.user);
      toast.success(`Welcome back, ${res.user.name.split(" ")[0]}!`);
      const next = params.get("next");
      const target = next && next.startsWith("/admin") && canAccess(next.split("?")[0], res.user.role) ? next : homeForRole(res.user.role);
      router.replace(target);
    },
    [setAuth, router, params],
  );
}

function EmailForm() {
  const finish = useFinishLogin();
  const [show, setShow] = useState(false);
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { email: "", password: "" } });

  const onSubmit = handleSubmit(async (values) => {
    try {
      const { data } = await api.post<AuthResponse>("/auth/login", values);
      finish(data);
    } catch (e) {
      toast.error(getErrorMessage(e, "Invalid credentials"));
    }
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <Field label="Email" error={errors.email?.message}>
        {(id) => <Input id={id} type="email" autoComplete="username" placeholder="you@restaurant.com" icon={<Mail />} invalid={!!errors.email} {...register("email")} />}
      </Field>
      <Field label="Password" error={errors.password?.message}>
        {(id) => (
          <div className="relative">
            <Input id={id} type={show ? "text" : "password"} autoComplete="current-password" placeholder="••••••••" icon={<Lock />} invalid={!!errors.password} className="pr-10" {...register("password")} />
            <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"} className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1.5 text-muted hover:text-text">
              {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        )}
      </Field>
      <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
        Sign in
      </Button>
      <div className="rounded-xl border border-dashed border-border bg-surface-2/50 p-3 text-xs text-muted">
        <p className="mb-2 font-semibold text-text">Demo accounts</p>
        <div className="flex flex-wrap gap-1.5">
          {[
            ["admin@pos.com", "admin123", "Admin"],
            ["manager@pos.com", "manager123", "Manager"],
            ["cashier@pos.com", "cashier123", "Cashier"],
            ["waiter@pos.com", "waiter123", "Waiter"],
            ["kitchen@pos.com", "kitchen123", "Kitchen"],
          ].map(([email, pw, label]) => (
            <button
              key={email}
              type="button"
              onClick={() => {
                setValue("email", email, { shouldValidate: true });
                setValue("password", pw, { shouldValidate: true });
              }}
              className="rounded-full bg-surface px-2.5 py-1 font-semibold text-text ring-1 ring-border transition hover:ring-primary"
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </form>
  );
}

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "del", "0", "ok"] as const;

function PinPad() {
  const finish = useFinishLogin();
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const controls = useAnimationControls();

  const submit = useCallback(
    async (value: string) => {
      if (value.length < 4 || loading) return;
      setLoading(true);
      try {
        const { data } = await api.post<AuthResponse>("/auth/pin-login", { pin: value });
        finish(data);
      } catch (e) {
        toast.error(getErrorMessage(e, "Invalid PIN"));
        controls.start({ x: [0, -12, 12, -8, 8, -4, 4, 0], transition: { duration: 0.45 } });
        setPin("");
      } finally {
        setLoading(false);
      }
    },
    [finish, controls, loading],
  );

  const press = useCallback(
    (k: string) => {
      if (loading) return;
      if (k === "del") return setPin((p) => p.slice(0, -1));
      if (k === "ok") return void submit(pin);
      setPin((p) => {
        if (p.length >= 6) return p;
        const next = p + k;
        if (next.length === 6) void submit(next);
        return next;
      });
    },
    [pin, submit, loading],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") press("del");
      else if (e.key === "Enter") press("ok");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [press]);

  return (
    <div className="flex flex-col items-center">
      <p className="mb-5 text-sm text-muted">Enter your 4–6 digit staff PIN</p>
      <motion.div animate={controls} className="mb-7 flex h-5 items-center gap-3" aria-live="polite" aria-label={`${pin.length} digits entered`}>
        {Array.from({ length: Math.max(4, pin.length) }).map((_, i) => (
          <motion.span
            key={i}
            animate={{ scale: i < pin.length ? 1 : 0.7 }}
            transition={{ type: "spring", stiffness: 500, damping: 20 }}
            className={cn("h-3.5 w-3.5 rounded-full transition-colors", i < pin.length ? "bg-brand-gradient shadow-glow" : "bg-border")}
          />
        ))}
      </motion.div>
      <div className="grid w-full max-w-[300px] grid-cols-3 gap-3">
        {KEYS.map((k, i) => (
          <motion.button
            key={k}
            type="button"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.03 }}
            whileTap={{ scale: 0.9 }}
            onClick={() => press(k)}
            disabled={loading || (k === "ok" && pin.length < 4)}
            aria-label={k === "del" ? "Delete digit" : k === "ok" ? "Sign in" : `Digit ${k}`}
            className={cn(
              "flex aspect-[1.25] items-center justify-center rounded-2xl text-2xl font-bold tabular transition-colors disabled:opacity-40",
              k === "ok" ? "bg-brand-gradient text-white shadow-glow" : k === "del" ? "bg-surface-2 text-muted hover:text-text" : "bg-surface-2 hover:bg-primary-soft hover:text-primary",
            )}
          >
            {k === "del" ? <Delete className="h-6 w-6" /> : k === "ok" ? loading ? <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : <Check className="h-7 w-7" /> : k}
          </motion.button>
        ))}
      </div>
      <p className="mt-5 text-xs text-muted">Demo PINs: 1234 admin · 5678 manager · 1111 cashier · 2222 waiter · 3333 kitchen</p>
    </div>
  );
}

function LoginInner() {
  const [tab, setTab] = useState<"email" | "pin">("email");
  const params = useSearchParams();
  const router = useRouter();
  const { token, user, hydrated } = useAuth();
  const { data: settings } = useSettings();

  useEffect(() => {
    if (params.get("expired")) toast.error("Your session expired. Please sign in again.", { id: "expired" });
  }, [params]);

  useEffect(() => {
    if (hydrated && token && user) router.replace(homeForRole(user.role));
  }, [hydrated, token, user, router]);

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <div className="relative hidden overflow-hidden bg-sidebar lg:block">
        <div className="absolute inset-0 opacity-60">
          <SmartImage src="https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=1400&q=80" alt="" sizes="55vw" priority />
        </div>
        <div className="absolute inset-0 bg-gradient-to-br from-slate-950/90 via-slate-950/60 to-orange-900/50" />
        <div className="absolute -top-24 -left-24 h-96 w-96 rounded-full bg-orange-500/30 blur-3xl animate-blob" />
        <div className="relative flex h-full flex-col justify-between p-12 text-white">
          <Link href="/" className="flex items-center gap-3">
            <BrandLogo src={settings?.logo} alt={settings?.restaurantName ?? "Sarder's Kitchen"} size="lg" />
            <span className="text-xl font-extrabold tracking-tight">{settings?.restaurantName ?? "Sarder's Kitchen"}</span>
          </Link>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}>
            <h2 className="max-w-md text-5xl leading-[1.05] font-extrabold tracking-tight">
              Run every service <span className="text-brand-gradient">beautifully.</span>
            </h2>
            <p className="mt-4 max-w-md text-lg text-slate-300">Orders, kitchen, tables and payments — all in one fast, realtime point of sale.</p>
            <div className="mt-8 flex gap-6">
              {[
                ["Realtime", "Kitchen display"],
                ["Split", "Payments"],
                ["Live", "Reports"],
              ].map(([a, b]) => (
                <div key={a}>
                  <p className="text-2xl font-extrabold">{a}</p>
                  <p className="text-sm text-slate-400">{b}</p>
                </div>
              ))}
            </div>
          </motion.div>
          <p className="text-sm text-slate-500">© {new Date().getFullYear()} {settings?.restaurantName ?? "Sarder's Kitchen"}</p>
        </div>
      </div>

      <div className="relative flex items-center justify-center p-6">
        <div className="absolute top-4 right-4 left-4 flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-semibold text-muted hover:text-text">
            <ArrowLeft className="h-4 w-4" /> Website
          </Link>
          <ThemeToggle />
        </div>
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }} className="w-full max-w-[420px]">
          <div className="mb-8 text-center">
            <BrandLogo src={settings?.logo} alt={settings?.restaurantName ?? "Sarder's Kitchen"} size="lg" className="mx-auto mb-4 lg:hidden" />
            <h1 className="text-[28px] font-extrabold tracking-tight">Staff sign in</h1>
            <p className="mt-1 text-sm text-muted">Use your email or a quick PIN to start your shift.</p>
          </div>
          <Tabs
            value={tab}
            onChange={setTab}
            className="mb-6 flex w-full [&>button]:flex-1 [&>button]:justify-center"
            items={[
              { value: "email", label: <span className="flex items-center gap-1.5"><KeyRound className="h-4 w-4" />Email</span> },
              { value: "pin", label: <span className="flex items-center gap-1.5"><Grid3x3 className="h-4 w-4" />PIN pad</span> },
            ]}
          />
          <AnimatePresence mode="wait">
            <motion.div key={tab} initial={{ opacity: 0, x: tab === "pin" ? 16 : -16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: tab === "pin" ? -16 : 16 }} transition={{ duration: 0.2 }}>
              {tab === "email" ? <EmailForm /> : <PinPad />}
            </motion.div>
          </AnimatePresence>
        </motion.div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginInner />
    </Suspense>
  );
}
