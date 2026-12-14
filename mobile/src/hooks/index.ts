import { useEffect } from 'react';
import { Alert } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Toast from 'react-native-toast-message';
import { io, Socket } from 'socket.io-client';
import { api } from '../api';
import { apiOrigin } from '../config';
import { useAuth } from '../store/auth';
import { apiError, setCurrencySymbol } from '../utils/format';

export const toast = {
  success: (text1: string, text2?: string) => Toast.show({ type: 'success', text1, text2 }),
  error: (text1: string, text2?: string) => Toast.show({ type: 'error', text1, text2 }),
  info: (text1: string, text2?: string) => Toast.show({ type: 'info', text1, text2 }),
  apiError: (e: unknown, title = 'Request failed') =>
    Toast.show({ type: 'error', text1: title, text2: apiError(e) }),
};

export function confirm(
  title: string,
  message: string,
  onConfirm: () => void,
  confirmText = 'Confirm',
  destructive = true,
) {
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: confirmText, style: destructive ? 'destructive' : 'default', onPress: onConfirm },
  ]);
}

export function useSettings() {
  const q = useQuery({ queryKey: ['settings'], queryFn: api.settings, staleTime: 5 * 60_000 });
  useEffect(() => {
    if (q.data?.currencySymbol) {
      setCurrencySymbol(q.data.currencySymbol);
    }
  }, [q.data?.currencySymbol]);
  return q;
}

let socket: Socket | null = null;
export const getSocket = () => socket;

/**
 * Connects to the Socket.IO `/realtime` namespace and invalidates relevant
 * React Query caches when server events arrive.
 */
export function useRealtime(onEvent?: (event: string, payload: unknown) => void) {
  const token = useAuth(s => s.token);
  const apiUrl = useAuth(s => s.apiUrl);
  const qc = useQueryClient();

  useEffect(() => {
    if (!token) {
      return;
    }
    const s = io(`${apiOrigin(apiUrl)}/realtime`, {
      auth: { token },
      transports: ['websocket'],
      reconnection: true,
      reconnectionDelay: 1500,
    });
    socket = s;
    const invalidateOrders = () => {
      qc.invalidateQueries({ queryKey: ['orders'] });
      qc.invalidateQueries({ queryKey: ['order'] });
      qc.invalidateQueries({ queryKey: ['kitchen'] });
      qc.invalidateQueries({ queryKey: ['tables'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    };
    const handlers: Record<string, (p: unknown) => void> = {
      'order:created': invalidateOrders,
      'order:updated': invalidateOrders,
      'order:status': invalidateOrders,
      'table:updated': () => qc.invalidateQueries({ queryKey: ['tables'] }),
      'reservation:created': () => {
        qc.invalidateQueries({ queryKey: ['reservations'] });
        qc.invalidateQueries({ queryKey: ['dashboard'] });
      },
      'inventory:low': () => qc.invalidateQueries({ queryKey: ['inventory'] }),
    };
    Object.entries(handlers).forEach(([ev, fn]) =>
      s.on(ev, (payload: unknown) => {
        fn(payload);
        onEvent?.(ev, payload);
      }),
    );
    return () => {
      s.removeAllListeners();
      s.disconnect();
      if (socket === s) {
        socket = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, apiUrl, qc]);
}
