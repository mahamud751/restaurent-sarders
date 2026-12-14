"use client";

import { useEffect, useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider, useTheme } from "next-themes";
import { Toaster } from "sonner";
import { MotionConfig } from "framer-motion";
import axios from "axios";

function ToastLayer() {
  const { resolvedTheme } = useTheme();
  useEffect(() => {
    const el = document.getElementById("toast-layer");
    try {
      if (el && !el.matches(":popover-open")) el.showPopover();
    } catch {
      /* noop */
    }
  }, []);
  return (
    // Lives in the top layer (popover) so toasts stay visible above native modal dialogs
    <div id="toast-layer" popover="manual" className="pointer-events-none m-0 h-0 w-0 overflow-visible border-0 bg-transparent p-0">
      <div className="pointer-events-auto">
        <Toaster
          position="top-right"
          richColors
          closeButton
          theme={(resolvedTheme as "light" | "dark") ?? "light"}
          toastOptions={{ style: { borderRadius: 14, fontFamily: "var(--font-jakarta)" } }}
        />
      </div>
    </div>
  );
}

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 15_000,
            refetchOnWindowFocus: false,
            retry: (count, err) => {
              if (axios.isAxiosError(err) && err.response && err.response.status < 500) return false;
              return count < 2;
            },
          },
        },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
        <MotionConfig reducedMotion="user">
          {children}
          <ToastLayer />
        </MotionConfig>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
