"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useAuth } from "@/store/auth";
import { useUi } from "@/store/ui";
import { api } from "@/lib/api";
import { canAccess, homeForRole } from "@/lib/roles";
import { useRealtime } from "@/lib/socket";
import type { User } from "@/lib/types";
import { Sidebar, SidebarContent } from "./sidebar";
import { Topbar } from "./topbar";
import { Overlay, Button, EmptyState, BrandLogo } from "@/components/ui";

function FullScreenLoader() {
  return (
    <div className="flex h-dvh items-center justify-center bg-bg">
      <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center gap-4">
        <BrandLogo size="xl" className="animate-pulse" />
        <p className="text-sm font-medium text-muted">Loading workspace…</p>
      </motion.div>
    </div>
  );
}

function RealtimeBridge() {
  useRealtime();
  return null;
}

export function AdminShell({ children }: { children: ReactNode }) {
  const { token, user, hydrated, setUser } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const mobileNavOpen = useUi((s) => s.mobileNavOpen);
  const setMobileNav = useUi((s) => s.setMobileNav);

  useEffect(() => {
    if (hydrated && !token) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [hydrated, token, router, pathname]);

  // Refresh the current user (role/active changes) on load
  const me = useQuery({
    queryKey: ["auth", "me", token],
    queryFn: async () => (await api.get<User>("/auth/me")).data,
    enabled: hydrated && !!token,
    staleTime: 5 * 60_000,
  });
  useEffect(() => {
    if (me.data) setUser(me.data);
  }, [me.data, setUser]);

  if (!hydrated || !token || !user) return <FullScreenLoader />;

  const allowed = canAccess(pathname, user.role);

  return (
    <div className="flex h-dvh overflow-hidden bg-bg">
      <RealtimeBridge />
      <Sidebar />
      <Overlay open={mobileNavOpen} onClose={() => setMobileNav(false)} variant="left" label="Navigation" panelClassName="w-[280px] max-w-[85vw] bg-sidebar">
        <SidebarContent collapsed={false} onNavigate={() => setMobileNav(false)} />
      </Overlay>
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main id="main" className="relative min-h-0 flex-1 overflow-y-auto">
          {allowed ? (
            <motion.div
              key={pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              className="h-full"
            >
              {children}
            </motion.div>
          ) : (
            <EmptyState
              icon={ShieldAlert}
              title="Access restricted"
              description="Your role doesn't have permission to view this page. Ask a manager if you need access."
              action={
                <Link href={homeForRole(user.role)}>
                  <Button>Go to my workspace</Button>
                </Link>
              }
              className="h-full"
            />
          )}
        </main>
      </div>
    </div>
  );
}

/** Standard padded container for admin pages */
export function PageContainer({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-[1600px] p-4 sm:p-6 lg:p-8 ${className ?? ""}`}>{children}</div>;
}
