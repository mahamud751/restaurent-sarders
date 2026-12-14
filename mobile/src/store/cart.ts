import { create } from 'zustand';
import type { Customer, Discount, MenuItem, OrderType } from '../types';

export interface CartLine {
  key: string;
  item: MenuItem;
  quantity: number;
  addonIds: string[];
  notes: string;
}

/** When set, items are appended to an existing order instead of creating one. */
export interface CartTarget {
  orderId: string;
  orderNumber: number;
  tableName?: string | null;
}

interface CartState {
  lines: CartLine[];
  type: OrderType;
  tableId: string | null;
  tableName: string | null;
  guests: number;
  customer: Pick<Customer, 'id' | 'name' | 'phone'> | null;
  notes: string;
  deliveryAddress: string;
  discount: Discount | null;
  target: CartTarget | null;
  add: (item: MenuItem, quantity: number, addonIds: string[], notes: string) => void;
  updateLine: (key: string, patch: Partial<Pick<CartLine, 'quantity' | 'addonIds' | 'notes'>>) => void;
  inc: (key: string) => void;
  dec: (key: string) => void;
  remove: (key: string) => void;
  setType: (t: OrderType) => void;
  setTable: (id: string | null, name: string | null) => void;
  setGuests: (n: number) => void;
  setCustomer: (c: CartState['customer']) => void;
  setNotes: (s: string) => void;
  setDeliveryAddress: (s: string) => void;
  setDiscount: (d: Discount | null) => void;
  setTarget: (t: CartTarget | null) => void;
  clear: () => void;
}

const initial = {
  lines: [] as CartLine[],
  type: 'DINE_IN' as OrderType,
  tableId: null,
  tableName: null,
  guests: 2,
  customer: null,
  notes: '',
  deliveryAddress: '',
  discount: null,
  target: null,
};

export const lineUnitPrice = (l: Pick<CartLine, 'item' | 'addonIds'>) =>
  Number(l.item.price) +
  l.item.addons
    .filter(a => l.addonIds.includes(a.id))
    .reduce((s, a) => s + Number(a.price), 0);

export const lineTotal = (l: CartLine) => lineUnitPrice(l) * l.quantity;

export const useCart = create<CartState>(set => ({
  ...initial,
  add: (item, quantity, addonIds, notes) =>
    set(s => {
      const sorted = [...addonIds].sort();
      const existing = s.lines.find(
        l =>
          l.item.id === item.id &&
          l.notes === notes &&
          [...l.addonIds].sort().join(',') === sorted.join(','),
      );
      if (existing) {
        return {
          lines: s.lines.map(l =>
            l.key === existing.key ? { ...l, quantity: l.quantity + quantity } : l,
          ),
        };
      }
      const key = `${item.id}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      return { lines: [...s.lines, { key, item, quantity, addonIds: sorted, notes }] };
    }),
  updateLine: (key, p) =>
    set(s => ({ lines: s.lines.map(l => (l.key === key ? { ...l, ...p } : l)) })),
  inc: key =>
    set(s => ({
      lines: s.lines.map(l => (l.key === key ? { ...l, quantity: l.quantity + 1 } : l)),
    })),
  dec: key =>
    set(s => ({
      lines: s.lines
        .map(l => (l.key === key ? { ...l, quantity: l.quantity - 1 } : l))
        .filter(l => l.quantity > 0),
    })),
  remove: key => set(s => ({ lines: s.lines.filter(l => l.key !== key) })),
  setType: type =>
    set(s => ({
      type,
      tableId: type === 'DINE_IN' ? s.tableId : null,
      tableName: type === 'DINE_IN' ? s.tableName : null,
    })),
  setTable: (tableId, tableName) => set({ tableId, tableName }),
  setGuests: guests => set({ guests: Math.max(1, guests) }),
  setCustomer: customer => set({ customer }),
  setNotes: notes => set({ notes }),
  setDeliveryAddress: deliveryAddress => set({ deliveryAddress }),
  setDiscount: discount => set({ discount }),
  setTarget: target => set({ ...initial, target }),
  clear: () => set({ ...initial }),
}));
