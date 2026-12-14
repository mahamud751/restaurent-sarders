"use client";

import { useQuery } from "@tanstack/react-query";
import { useCallback } from "react";
import { api } from "./api";
import { formatMoney } from "./utils";
import type { Category, DiningTable, MenuItem, Settings } from "./types";

export const qk = {
  settings: ["settings"] as const,
  categories: (includeInactive = false) => ["categories", { includeInactive }] as const,
  menuItems: (params: Record<string, unknown> = {}) => ["menu-items", params] as const,
  tables: (params: Record<string, unknown> = {}) => ["tables", params] as const,
  areas: ["tables", "areas"] as const,
  orders: (params: Record<string, unknown> = {}) => ["orders", params] as const,
  order: (id: string) => ["orders", "detail", id] as const,
  activeOrders: ["orders", "active"] as const,
  kitchen: ["orders", "kitchen"] as const,
  customers: (params: Record<string, unknown> = {}) => ["customers", params] as const,
  customer: (id: string) => ["customers", "detail", id] as const,
  dashboard: ["reports", "dashboard"] as const,
};

export const DEFAULT_SETTINGS: Settings = {
  id: "default",
  restaurantName: "Sarder's Kitchen",
  tagline: "Crispy spicy chicken, creamy pasta, burgers & fresh juice bar in Mirpur 10",
  address: "House #08, Road #06, Block-C, Mirpur 10, Dhaka",
  phone: "+880 1675-456143",
  email: "hello@sarderskitchen.com",
  currency: "BDT",
  currencySymbol: "৳",
  taxRate: 5,
  serviceChargeRate: 0,
  loyaltyRate: 1,
  receiptFooter: "Thank you for dining at Sarder's Kitchen, Mirpur 10!",
  logo: "/logo.png",
};

export function useSettings() {
  return useQuery({
    queryKey: qk.settings,
    queryFn: async () => (await api.get<Settings>("/settings")).data,
    staleTime: 5 * 60_000,
  });
}

/** Returns a currency formatter using settings.currencySymbol */
export function useMoney() {
  const { data } = useSettings();
  const symbol = data?.currencySymbol ?? "$";
  return useCallback((v: number | string | null | undefined) => formatMoney(v, symbol), [symbol]);
}

export function useCategories(includeInactive = false) {
  return useQuery({
    queryKey: qk.categories(includeInactive),
    queryFn: async () =>
      (await api.get<Category[]>("/categories", { params: includeInactive ? { includeInactive: true } : {} })).data,
    staleTime: 60_000,
  });
}

export function useMenuItems(params: { categoryId?: string; search?: string; available?: boolean; featured?: boolean } = {}) {
  return useQuery({
    queryKey: qk.menuItems(params),
    queryFn: async () => {
      const p: Record<string, unknown> = {};
      if (params.categoryId) p.categoryId = params.categoryId;
      if (params.search) p.search = params.search;
      if (params.available) p.available = true;
      if (params.featured) p.featured = true;
      return (await api.get<MenuItem[]>("/menu-items", { params: p })).data;
    },
    staleTime: 30_000,
  });
}

export function useTables(params: { area?: string; status?: string } = {}) {
  return useQuery({
    queryKey: qk.tables(params),
    queryFn: async () => (await api.get<DiningTable[]>("/tables", { params })).data,
  });
}
