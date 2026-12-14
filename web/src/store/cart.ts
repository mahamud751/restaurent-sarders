"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { DiscountType, OrderType } from "@/lib/types";

export interface CartAddon {
  id: string;
  name: string;
  price: number;
}

export interface CartLine {
  key: string;
  menuItemId: string;
  name: string;
  image: string | null;
  basePrice: number;
  addons: CartAddon[];
  quantity: number;
  notes: string;
}

export interface CartCustomer {
  id: string;
  name: string;
  phone: string | null;
}

export interface CartDiscount {
  code: string;
  type: DiscountType;
  value: number;
  minOrder: number;
}

interface CartState {
  lines: CartLine[];
  orderType: OrderType;
  tableId: string | null;
  customer: CartCustomer | null;
  guests: number;
  discount: CartDiscount | null;
  notes: string;
  deliveryAddress: string;
  /** When set, the POS is adding items / taking payment for an existing order */
  activeOrderId: string | null;
  addLine: (line: Omit<CartLine, "key">) => void;
  updateLine: (key: string, patch: Partial<Omit<CartLine, "key">>) => void;
  setQty: (key: string, qty: number) => void;
  removeLine: (key: string) => void;
  setOrderType: (t: OrderType) => void;
  setTable: (id: string | null) => void;
  setCustomer: (c: CartCustomer | null) => void;
  setGuests: (n: number) => void;
  setDiscount: (d: CartDiscount | null) => void;
  setNotes: (s: string) => void;
  setDeliveryAddress: (s: string) => void;
  setActiveOrder: (id: string | null) => void;
  clear: () => void;
}

export const lineUnitPrice = (l: CartLine) => l.basePrice + l.addons.reduce((s, a) => s + Number(a.price), 0);
export const lineTotal = (l: CartLine) => lineUnitPrice(l) * l.quantity;

const signature = (l: Pick<CartLine, "menuItemId" | "addons" | "notes">) =>
  `${l.menuItemId}|${l.addons
    .map((a) => a.id)
    .sort()
    .join(",")}|${l.notes.trim()}`;

const initial = {
  lines: [] as CartLine[],
  orderType: "DINE_IN" as OrderType,
  tableId: null,
  customer: null,
  guests: 1,
  discount: null,
  notes: "",
  deliveryAddress: "",
  activeOrderId: null,
};

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      ...initial,
      addLine: (line) =>
        set((s) => {
          const sig = signature(line);
          const existing = s.lines.find((l) => signature(l) === sig);
          if (existing) {
            return {
              lines: s.lines.map((l) => (l.key === existing.key ? { ...l, quantity: l.quantity + line.quantity } : l)),
            };
          }
          const key = `${line.menuItemId}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
          return { lines: [...s.lines, { ...line, key }] };
        }),
      updateLine: (key, patch) => set((s) => ({ lines: s.lines.map((l) => (l.key === key ? { ...l, ...patch } : l)) })),
      setQty: (key, qty) =>
        set((s) => ({
          lines: qty <= 0 ? s.lines.filter((l) => l.key !== key) : s.lines.map((l) => (l.key === key ? { ...l, quantity: qty } : l)),
        })),
      removeLine: (key) => set((s) => ({ lines: s.lines.filter((l) => l.key !== key) })),
      setOrderType: (orderType) => set((s) => ({ orderType, tableId: orderType === "DINE_IN" ? s.tableId : null })),
      setTable: (tableId) => set({ tableId }),
      setCustomer: (customer) => set({ customer }),
      setGuests: (guests) => set({ guests: Math.max(1, guests) }),
      setDiscount: (discount) => set({ discount }),
      setNotes: (notes) => set({ notes }),
      setDeliveryAddress: (deliveryAddress) => set({ deliveryAddress }),
      setActiveOrder: (activeOrderId) => set({ activeOrderId }),
      clear: () => set({ ...initial }),
    }),
    { name: "pos-cart", storage: createJSONStorage(() => localStorage) },
  ),
);
