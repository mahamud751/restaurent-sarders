"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

export interface AppNotification {
  id: string;
  title: string;
  body?: string;
  href?: string;
  kind: "order" | "reservation" | "inventory" | "table" | "info";
  createdAt: string;
  read: boolean;
}

interface UiState {
  sidebarCollapsed: boolean;
  mobileNavOpen: boolean;
  kitchenSound: boolean;
  notifications: AppNotification[];
  toggleSidebar: () => void;
  setMobileNav: (open: boolean) => void;
  setKitchenSound: (on: boolean) => void;
  pushNotification: (n: Omit<AppNotification, "id" | "createdAt" | "read">) => void;
  markAllRead: () => void;
  clearNotifications: () => void;
}

export const useUi = create<UiState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      mobileNavOpen: false,
      kitchenSound: true,
      notifications: [],
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setMobileNav: (mobileNavOpen) => set({ mobileNavOpen }),
      setKitchenSound: (kitchenSound) => set({ kitchenSound }),
      pushNotification: (n) =>
        set((s) => ({
          notifications: [
            { ...n, id: Math.random().toString(36).slice(2), createdAt: new Date().toISOString(), read: false },
            ...s.notifications,
          ].slice(0, 30),
        })),
      markAllRead: () => set((s) => ({ notifications: s.notifications.map((n) => ({ ...n, read: true })) })),
      clearNotifications: () => set({ notifications: [] }),
    }),
    {
      name: "pos-ui",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ sidebarCollapsed: s.sidebarCollapsed, kitchenSound: s.kitchenSound, notifications: s.notifications }),
    },
  ),
);
