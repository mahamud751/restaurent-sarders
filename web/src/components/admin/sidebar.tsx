"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { ChevronsLeft } from "lucide-react";
import { BrandLogo } from "@/components/ui";
import { NAV_ITEMS, type NavItem } from "@/lib/roles";
import { useAuth } from "@/store/auth";
import { useUi } from "@/store/ui";
import { useSettings } from "@/lib/queries";
import { cn } from "@/lib/utils";

const GROUPS: NavItem["group"][] = ["Operations", "Management", "Insights", "System"];

export function SidebarContent({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const role = useAuth((s) => s.user?.role);
  const { data: settings } = useSettings();
  const items = NAV_ITEMS.filter((n) => role && n.roles.includes(role));

  return (
    <div className="flex h-full flex-col bg-sidebar text-slate-300">
      <div className={cn("flex h-16 shrink-0 items-center gap-3 px-5", collapsed && "justify-center px-0")}>
        <Link href="/" className="flex items-center gap-3" onClick={onNavigate}>
          <BrandLogo src={settings?.logo} alt={settings?.restaurantName ?? "Sarder's Kitchen"} size="md" />
          {!collapsed && (
            <span className="min-w-0">
              <span className="block truncate text-[15px] font-extrabold tracking-tight text-white">{settings?.restaurantName ?? "Sarder's Kitchen"}</span>
              <span className="block text-[11px] font-medium text-slate-500">Point of Sale</span>
            </span>
          )}
        </Link>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 pb-4 scrollbar-none" aria-label="Main">
        {GROUPS.map((g) => {
          const groupItems = items.filter((i) => i.group === g);
          if (!groupItems.length) return null;
          return (
            <div key={g} className="mt-4 first:mt-1">
              {!collapsed ? (
                <p className="px-3 pb-1.5 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">{g}</p>
              ) : (
                <div className="mx-auto mb-2 h-px w-8 bg-slate-800" />
              )}
              <ul className="space-y-0.5">
                {groupItems.map((item) => {
                  const active = pathname === item.href || pathname.startsWith(item.href + "/");
                  const Icon = item.icon;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={onNavigate}
                        title={collapsed ? item.label : undefined}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "group relative flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors",
                          collapsed && "justify-center px-0",
                          active ? "text-white" : "text-slate-400 hover:bg-white/5 hover:text-white",
                        )}
                      >
                        {active && (
                          <motion.span
                            layoutId="sidebar-active"
                            className="absolute inset-0 rounded-xl bg-brand-gradient shadow-glow"
                            transition={{ type: "spring", stiffness: 380, damping: 32 }}
                          />
                        )}
                        <Icon className="relative h-[18px] w-[18px] shrink-0" />
                        {!collapsed && <span className="relative truncate">{item.label}</span>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>
    </div>
  );
}

export function Sidebar() {
  const collapsed = useUi((s) => s.sidebarCollapsed);
  const toggle = useUi((s) => s.toggleSidebar);
  return (
    <motion.aside
      animate={{ width: collapsed ? 76 : 264 }}
      transition={{ type: "spring", stiffness: 300, damping: 32 }}
      className="relative hidden h-dvh shrink-0 border-r border-slate-800/60 lg:block print:hidden"
    >
      <SidebarContent collapsed={collapsed} />
      <button
        type="button"
        onClick={toggle}
        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        className="absolute top-20 -right-3 z-10 flex h-6 w-6 items-center justify-center rounded-full border border-slate-700 bg-slate-900 text-slate-400 shadow transition hover:text-white"
      >
        <ChevronsLeft className={cn("h-3.5 w-3.5 transition-transform", collapsed && "rotate-180")} />
      </button>
    </motion.aside>
  );
}
