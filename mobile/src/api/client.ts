import axios, { AxiosError } from 'axios';
import { useAuth } from '../store/auth';

export const http = axios.create({ timeout: 15000 });

http.interceptors.request.use(config => {
  const { apiUrl, token } = useAuth.getState();
  config.baseURL = apiUrl;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

type Listener = () => void;
let onUnauthorized: Listener | null = null;
export function setUnauthorizedHandler(fn: Listener) {
  onUnauthorized = fn;
}

http.interceptors.response.use(
  res => res,
  (error: AxiosError) => {
    const url = error.config?.url ?? '';
    const isAuthCall = url.includes('/auth/login') || url.includes('/auth/pin-login');
    if (error.response?.status === 401 && !isAuthCall && useAuth.getState().token) {
      useAuth
        .getState()
        .logout()
        .finally(() => onUnauthorized?.());
    }
    return Promise.reject(error);
  },
);

export async function get<T>(url: string, params?: Record<string, unknown>): Promise<T> {
  const cleaned: Record<string, unknown> = {};
  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        cleaned[k] = v;
      }
    });
  }
  const res = await http.get<T>(url, { params: cleaned });
  return res.data;
}
export async function post<T>(url: string, body?: unknown): Promise<T> {
  return (await http.post<T>(url, body)).data;
}
export async function patch<T>(url: string, body?: unknown): Promise<T> {
  return (await http.patch<T>(url, body)).data;
}
export async function del<T>(url: string): Promise<T> {
  return (await http.delete<T>(url)).data;
}
