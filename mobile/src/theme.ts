import { Platform, ViewStyle } from 'react-native';

export const colors = {
  primary: '#F97316',
  primary600: '#EA580C',
  primarySoft: '#FFF7ED',
  amber: '#F59E0B',
  background: '#F8FAFC',
  surface: '#FFFFFF',
  surface2: '#F1F5F9',
  border: '#E2E8F0',
  text: '#0F172A',
  textMuted: '#64748B',
  sidebar: '#0F172A',
  success: '#10B981',
  warning: '#F59E0B',
  danger: '#EF4444',
  info: '#3B82F6',
  violet: '#8B5CF6',
  slate: '#64748B',
  white: '#FFFFFF',
  overlay: 'rgba(15,23,42,0.45)',
};

export const gradient = ['#F97316', '#F59E0B'] as const;

export const radius = { sm: 10, md: 16, lg: 24, full: 999 };

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

export const fontSize = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 18,
  xl: 22,
  xxl: 28,
  xxxl: 36,
  huge: 48,
};

export const motion = { press: 150, enter: 250, page: 400, stagger: 40 };

export const shadow: { card: ViewStyle; floating: ViewStyle } = {
  card: Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#0F172A',
      shadowOpacity: 0.06,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 6 },
    },
    default: { elevation: 2, shadowColor: '#0F172A' },
  }) as ViewStyle,
  floating: Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#F97316',
      shadowOpacity: 0.45,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: 10 },
    },
    default: { elevation: 8, shadowColor: '#F97316' },
  }) as ViewStyle,
};

export const orderStatusColor: Record<string, string> = {
  PENDING: colors.warning,
  PREPARING: colors.info,
  READY: colors.success,
  SERVED: colors.violet,
  COMPLETED: colors.slate,
  CANCELLED: colors.danger,
};

export const tableStatusColor: Record<string, string> = {
  AVAILABLE: colors.success,
  OCCUPIED: colors.primary,
  RESERVED: colors.info,
  CLEANING: colors.warning,
};

export const paymentStatusColor: Record<string, string> = {
  UNPAID: colors.danger,
  PARTIAL: colors.warning,
  PAID: colors.success,
  REFUNDED: colors.slate,
};

export const reservationStatusColor: Record<string, string> = {
  PENDING: colors.warning,
  CONFIRMED: colors.info,
  SEATED: colors.primary,
  COMPLETED: colors.success,
  CANCELLED: colors.danger,
  NO_SHOW: colors.slate,
};

/** Hex color + alpha (0..1) → rgba string */
export function alpha(hex: string, a: number): string {
  const h = hex.replace('#', '');
  const full =
    h.length === 3
      ? h
          .split('')
          .map(c => c + c)
          .join('')
      : h;
  const n = parseInt(full.slice(0, 6), 16);
  if (Number.isNaN(n)) {
    return `rgba(100,116,139,${a})`;
  }
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
