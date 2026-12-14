"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { AnimatePresence, motion } from "framer-motion";
import { Menu, X, Sun, Moon, MapPin, Phone, Mail, Clock, LogIn, CalendarCheck } from "lucide-react";
import { BrandLogo, Button } from "@/components/ui";
import { useSettings, DEFAULT_SETTINGS } from "@/lib/queries";
import { useIsClient } from "@/lib/hooks";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/menu", label: "Menu" },
  { href: "/reservation", label: "Reserve a Table" },
];

export function PublicNavbar() {
  const pathname = usePathname();
  const { data } = useSettings();
  const settings = data ?? DEFAULT_SETTINGS;
  const { resolvedTheme, setTheme } = useTheme();
  const isClient = useIsClient();
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-surface/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <BrandLogo src={settings.logo} alt={settings.restaurantName} size="md" />
          <div className="leading-tight">
            <span className="block text-base font-extrabold tracking-tight">{settings.restaurantName}</span>
            {settings.tagline && <span className="hidden text-[11px] text-muted sm:block">{settings.tagline}</span>}
          </div>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
          {LINKS.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "relative rounded-full px-4 py-2 text-sm font-semibold transition-colors",
                  active ? "text-primary" : "text-muted hover:text-text",
                )}
              >
                {active && (
                  <motion.span
                    layoutId="public-nav-pill"
                    className="absolute inset-0 rounded-full bg-primary-soft"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  />
                )}
                <span className="relative">{link.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          {isClient && (
            <button
              type="button"
              aria-label="Toggle theme"
              onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
              className="flex h-9 w-9 items-center justify-center rounded-xl text-muted transition hover:bg-surface-2 hover:text-text"
            >
              {resolvedTheme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          )}
          <Link href="/login" className="hidden sm:inline-flex">
            <Button variant="outline" size="sm">
              <LogIn className="h-4 w-4" /> Staff POS
            </Button>
          </Link>
          <Link href="/reservation" className="hidden md:inline-flex">
            <Button size="sm">
              <CalendarCheck className="h-4 w-4" /> Book Table
            </Button>
          </Link>
          <button
            type="button"
            aria-label="Toggle menu"
            onClick={() => setOpen((v) => !v)}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-muted transition hover:bg-surface-2 hover:text-text md:hidden"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden border-t border-border bg-surface md:hidden"
          >
            <div className="space-y-1 px-4 py-3">
              {LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "block rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors",
                    pathname === link.href ? "bg-primary-soft text-primary" : "text-text hover:bg-surface-2",
                  )}
                >
                  {link.label}
                </Link>
              ))}
              <div className="grid grid-cols-2 gap-2 pt-2">
                <Link href="/login" onClick={() => setOpen(false)}>
                  <Button variant="outline" className="w-full" size="sm">
                    <LogIn className="h-4 w-4" /> Staff POS
                  </Button>
                </Link>
                <Link href="/reservation" onClick={() => setOpen(false)}>
                  <Button className="w-full" size="sm">
                    <CalendarCheck className="h-4 w-4" /> Book Table
                  </Button>
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

export function PublicFooter() {
  const { data } = useSettings();
  const settings = data ?? DEFAULT_SETTINGS;

  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-4 lg:px-8">
        <div className="space-y-3 md:col-span-2">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <BrandLogo src={settings.logo} alt={settings.restaurantName} size="md" />
            <span className="text-lg font-extrabold tracking-tight">{settings.restaurantName}</span>
          </Link>
          <p className="max-w-md text-sm leading-relaxed text-muted">
            {settings.tagline ?? "Wood-fired craft, seasonal ingredients, and warm hospitality — served fresh from our open kitchen every day."}
          </p>
          <div className="flex flex-wrap gap-x-5 gap-y-2 pt-1 text-xs text-muted">
            {settings.address && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-primary" /> {settings.address}
              </span>
            )}
            {settings.phone && (
              <span className="inline-flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5 text-primary" /> {settings.phone}
              </span>
            )}
            {settings.email && (
              <span className="inline-flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5 text-primary" /> {settings.email}
              </span>
            )}
          </div>
        </div>

        <div>
          <h3 className="text-xs font-bold tracking-wider text-muted uppercase">Explore</h3>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <Link href="/" className="text-muted transition hover:text-primary">
                Home
              </Link>
            </li>
            <li>
              <Link href="/menu" className="text-muted transition hover:text-primary">
                Full Menu
              </Link>
            </li>
            <li>
              <Link href="/reservation" className="text-muted transition hover:text-primary">
                Book a Table
              </Link>
            </li>
            <li>
              <a
                href="https://www.facebook.com/p/Sarders-Kitchen-61558448408905/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted transition hover:text-primary"
              >
                Facebook Page ↗
              </a>
            </li>
            <li>
              <Link href="/login" className="text-muted transition hover:text-primary">
                Staff POS Login
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-bold tracking-wider text-muted uppercase">Hours & Location</h3>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li className="flex items-center gap-2">
              <Clock className="h-3.5 w-3.5 text-primary" /> Open Daily: 11:00 AM – 11:30 PM
            </li>
            <li className="flex items-center gap-2">
              <MapPin className="h-3.5 w-3.5 text-primary" /> Mirpur 10, Block-C, Dhaka
            </li>
            <li className="flex items-center gap-2">
              <Phone className="h-3.5 w-3.5 text-primary" /> {settings.phone ?? "+880 1675-456143"}
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-border/70">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-4 text-xs text-muted sm:flex-row sm:px-6 lg:px-8">
          <p>
            © {new Date().getFullYear()} {settings.restaurantName}. All rights reserved.
          </p>
          <p>{settings.receiptFooter ?? "Crafted with fire & hospitality."}</p>
        </div>
      </div>
    </footer>
  );
}

export function PublicShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-bg text-text">
      <PublicNavbar />
      <main className="flex-1">{children}</main>
      <PublicFooter />
    </div>
  );
}
