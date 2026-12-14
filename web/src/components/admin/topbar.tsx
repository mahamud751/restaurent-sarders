"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { formatDistanceToNow, format } from "date-fns";
import { Bell, LogOut, Menu, Moon, Search, Sun, User as UserIcon, Settings, Globe, CheckCheck, Trash2, ShoppingBag, CalendarClock, Boxes, Info } from "lucide-react";
import { useAuth } from "@/store/auth";
import { useUi } from "@/store/ui";
import { useCart } from "@/store/cart";
import { useIsClient, useNow } from "@/lib/hooks";
import { useSocketConnected } from "@/lib/socket";
import { useQueryClient } from "@tanstack/react-query";
import { Avatar, RoleBadge } from "@/components/ui";
import { cn } from "@/lib/utils";

function Clock() {
  const now = useNow(1000);
  if (!now) return <span className="w-[120px]" />;
  const d = new Date(now);
  return (
    <div className="hidden text-right leading-tight md:block">
      <p className="text-sm font-bold tabular">{format(d, "HH:mm:ss")}</p>
      <p className="text-[11px] text-muted">{format(d, "EEE, MMM d")}</p>
    </div>
  );
}

export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const client = useIsClient();
  const dark = client && resolvedTheme === "dark";
  return (
    <button
      type="button"
      onClick={() => setTheme(dark ? "light" : "dark")}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      className={cn("relative flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl text-muted transition hover:bg-surface-2 hover:text-text", className)}
    >
      <Sun className={cn("absolute h-[18px] w-[18px] transition-all duration-300", dark ? "rotate-90 scale-0 opacity-0" : "rotate-0 scale-100 opacity-100")} />
      <Moon className={cn("absolute h-[18px] w-[18px] transition-all duration-300", dark ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-0 opacity-0")} />
    </button>
  );
}

const kindIcon = { order: ShoppingBag, reservation: CalendarClock, inventory: Boxes, table: Info, info: Info };

function Notifications() {
  const notifications = useUi((s) => s.notifications);
  const markAllRead = useUi((s) => s.markAllRead);
  const clear = useUi((s) => s.clearNotifications);
  const client = useIsClient();
  const unread = client ? notifications.filter((n) => !n.read).length : 0;
  return (
    <>
      <button
        type="button"
        popoverTarget="notif-popover"
        aria-label={`Notifications${unread ? ` (${unread} unread)` : ""}`}
        className="relative flex h-10 w-10 items-center justify-center rounded-xl text-muted transition hover:bg-surface-2 hover:text-text"
      >
        <Bell className="h-[18px] w-[18px]" />
        {unread > 0 && (
          <span className="absolute top-1.5 right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white ring-2 ring-surface">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      <div id="notif-popover" popover="auto" className="menu-popover w-[min(92vw,380px)]" onToggle={(e) => (e as unknown as ToggleEvent).newState === "closed" && markAllRead()}>
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <p className="text-sm font-bold">Notifications</p>
          <div className="flex gap-1">
            <button type="button" onClick={markAllRead} className="rounded-lg p-1.5 text-muted hover:bg-surface-2 hover:text-text" aria-label="Mark all read">
              <CheckCheck className="h-4 w-4" />
            </button>
            <button type="button" onClick={clear} className="rounded-lg p-1.5 text-muted hover:bg-surface-2 hover:text-text" aria-label="Clear notifications">
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="max-h-[60vh] overflow-y-auto">
          {client && notifications.length === 0 && <p className="px-4 py-10 text-center text-sm text-muted">You&apos;re all caught up 🎉</p>}
          {client &&
            notifications.map((n) => {
              const Icon = kindIcon[n.kind] ?? Info;
              const content = (
                <div className={cn("flex gap-3 px-4 py-3 transition-colors hover:bg-surface-2", !n.read && "bg-primary-soft/60")}>
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">{n.title}</p>
                    {n.body && <p className="truncate text-xs text-muted capitalize">{n.body}</p>}
                    <p className="mt-0.5 text-[11px] text-muted">{formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}</p>
                  </div>
                </div>
              );
              return n.href ? (
                <Link key={n.id} href={n.href} onClick={() => document.getElementById("notif-popover")?.hidePopover()}>
                  {content}
                </Link>
              ) : (
                <div key={n.id}>{content}</div>
              );
            })}
        </div>
      </div>
    </>
  );
}

function UserMenu() {
  const user = useAuth((s) => s.user);
  const logout = useAuth((s) => s.logout);
  const clearCart = useCart((s) => s.clear);
  const router = useRouter();
  const qc = useQueryClient();
  const close = () => document.getElementById("user-popover")?.hidePopover();
  return (
    <>
      <button type="button" popoverTarget="user-popover" className="flex items-center gap-2.5 rounded-xl py-1 pr-2 pl-1 transition hover:bg-surface-2" aria-label="User menu">
        <Avatar name={user?.name} src={user?.avatar} />
        <span className="hidden text-left leading-tight sm:block">
          <span className="block max-w-[140px] truncate text-sm font-bold">{user?.name}</span>
          <span className="block text-[11px] text-muted capitalize">{user?.role.toLowerCase()}</span>
        </span>
      </button>
      <div id="user-popover" popover="auto" className="menu-popover w-64">
        <div className="flex items-center gap-3 border-b border-border p-4">
          <Avatar name={user?.name} src={user?.avatar} className="h-11 w-11" />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold">{user?.name}</p>
            <p className="truncate text-xs text-muted">{user?.email}</p>
            {user && <RoleBadge role={user.role} />}
          </div>
        </div>
        <div className="p-1.5">
          <Link href="/admin/settings?tab=profile" onClick={close} className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium hover:bg-surface-2">
            <UserIcon className="h-4 w-4 text-muted" /> My profile
          </Link>
          <Link href="/admin/settings" onClick={close} className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium hover:bg-surface-2">
            <Settings className="h-4 w-4 text-muted" /> Settings
          </Link>
          <Link href="/" onClick={close} className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium hover:bg-surface-2">
            <Globe className="h-4 w-4 text-muted" /> View website
          </Link>
          <button
            type="button"
            onClick={() => {
              close();
              logout();
              clearCart();
              qc.clear();
              router.replace("/login");
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-danger hover:bg-red-500/10"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      </div>
    </>
  );
}

export function Topbar() {
  const setMobileNav = useUi((s) => s.setMobileNav);
  const role = useAuth((s) => s.user?.role);
  const router = useRouter();
  const [q, setQ] = useState("");
  const connected = useSocketConnected();
  const canSearchOrders = role && role !== "KITCHEN";

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b border-border bg-surface/80 px-4 backdrop-blur-xl sm:px-6 print:hidden">
      <button
        type="button"
        onClick={() => setMobileNav(true)}
        className="flex h-10 w-10 items-center justify-center rounded-xl text-muted hover:bg-surface-2 lg:hidden"
        aria-label="Open navigation"
      >
        <Menu className="h-5 w-5" />
      </button>
      {canSearchOrders ? (
        <form
          role="search"
          className="relative max-w-md flex-1"
          onSubmit={(e) => {
            e.preventDefault();
            router.push(`/admin/orders?search=${encodeURIComponent(q.trim())}`);
          }}
        >
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search orders by # or customer…"
            aria-label="Search orders"
            className="h-10 w-full rounded-xl border border-transparent bg-surface-2 pr-3 pl-9 text-sm outline-none transition focus:border-primary focus:bg-surface focus:ring-4 focus:ring-primary/15"
          />
        </form>
      ) : (
        <div className="flex-1" />
      )}
      <div className="ml-auto flex items-center gap-1 sm:gap-2">
        <span
          className={cn("hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold sm:inline-flex", connected ? "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400" : "bg-slate-500/12 text-muted")}
          title={connected ? "Realtime connected" : "Realtime offline – using polling"}
        >
          <span className={cn("h-1.5 w-1.5 rounded-full", connected ? "animate-pulse bg-emerald-500" : "bg-slate-400")} />
          {connected ? "Live" : "Offline"}
        </span>
        <Clock />
        <ThemeToggle />
        <Notifications />
        <UserMenu />
      </div>
    </header>
  );
}
