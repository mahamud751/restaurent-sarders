import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { DEFAULT_API_URL, STORAGE_KEYS, normalizeApiUrl } from '../config';
import type { Role, User } from '../types';

interface AuthState {
  hydrated: boolean;
  token: string | null;
  user: User | null;
  apiUrl: string;
  hydrate: () => Promise<void>;
  setSession: (token: string, user: User) => Promise<void>;
  setUser: (user: User) => Promise<void>;
  setApiUrl: (url: string) => Promise<string>;
  logout: () => Promise<void>;
}

export const useAuth = create<AuthState>((set, get) => ({
  hydrated: false,
  token: null,
  user: null,
  apiUrl: DEFAULT_API_URL,
  hydrate: async () => {
    try {
      const [token, userJson, url] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEYS.token),
        AsyncStorage.getItem(STORAGE_KEYS.user),
        AsyncStorage.getItem(STORAGE_KEYS.serverUrl),
      ]);
      set({
        token: token ?? null,
        user: userJson ? (JSON.parse(userJson) as User) : null,
        apiUrl: url || DEFAULT_API_URL,
        hydrated: true,
      });
    } catch {
      set({ hydrated: true });
    }
  },
  setSession: async (token, user) => {
    set({ token, user });
    await AsyncStorage.setItem(STORAGE_KEYS.token, token);
    await AsyncStorage.setItem(STORAGE_KEYS.user, JSON.stringify(user));
  },
  setUser: async user => {
    set({ user });
    await AsyncStorage.setItem(STORAGE_KEYS.user, JSON.stringify(user));
  },
  setApiUrl: async url => {
    const normalized = normalizeApiUrl(url);
    set({ apiUrl: normalized });
    await AsyncStorage.setItem(STORAGE_KEYS.serverUrl, normalized);
    return normalized;
  },
  logout: async () => {
    if (!get().token && !get().user) {
      return;
    }
    set({ token: null, user: null });
    await AsyncStorage.removeItem(STORAGE_KEYS.token);
    await AsyncStorage.removeItem(STORAGE_KEYS.user);
  },
}));

export const isMgmt = (role?: Role | null) => role === 'ADMIN' || role === 'MANAGER';

export type Feature =
  | 'dashboard'
  | 'pos'
  | 'tables'
  | 'orders'
  | 'kitchen'
  | 'admin'
  | 'settings'
  | 'cancel'
  | 'pay'
  | 'refund';

const FEATURES: Record<Role, Feature[]> = {
  ADMIN: ['dashboard', 'pos', 'tables', 'orders', 'kitchen', 'admin', 'settings', 'cancel', 'pay', 'refund'],
  MANAGER: ['dashboard', 'pos', 'tables', 'orders', 'kitchen', 'admin', 'cancel', 'pay', 'refund'],
  CASHIER: ['dashboard', 'pos', 'tables', 'orders', 'kitchen', 'cancel', 'pay'],
  WAITER: ['pos', 'tables', 'orders', 'kitchen', 'pay'],
  KITCHEN: ['kitchen'],
};

export function can(role: Role | undefined | null, feature: Feature): boolean {
  return !!role && FEATURES[role].includes(feature);
}

export function useCan(feature: Feature): boolean {
  const role = useAuth(s => s.user?.role);
  return can(role, feature);
}
