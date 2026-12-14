import { Platform } from 'react-native';

/**
 * Default API base URLs.
 * - Android emulator reaches the host machine through 10.0.2.2
 * - iOS simulator shares the host network, so localhost works
 * A physical device should use the "Server URL" setting on the login screen
 * (e.g. http://192.168.1.20:4000/api). The value is persisted.
 */
export const DEFAULT_API_URL =
  Platform.OS === 'android'
    ? 'http://10.0.2.2:4000/api'
    : 'http://localhost:4000/api';

export const STORAGE_KEYS = {
  token: 'pos.token',
  user: 'pos.user',
  serverUrl: 'pos.serverUrl',
} as const;

/** Normalise a user supplied server URL into an API base URL ending in /api */
export function normalizeApiUrl(input: string): string {
  let url = input.trim().replace(/\/+$/, '');
  if (!url) {
    return DEFAULT_API_URL;
  }
  if (!/^https?:\/\//i.test(url)) {
    url = `http://${url}`;
  }
  if (!/\/api$/i.test(url)) {
    url = `${url}/api`;
  }
  return url;
}

/** Origin (scheme+host+port) of an API base URL – used for Socket.IO and /uploads */
export function apiOrigin(apiUrl: string): string {
  return apiUrl.replace(/\/api\/?$/i, '');
}
