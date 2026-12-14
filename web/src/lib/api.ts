import axios, { AxiosError } from "axios";
import { useAuth } from "@/store/auth";

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api";
export const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL ?? "http://localhost:4000";

export const api = axios.create({
  baseURL: API_URL,
  timeout: 20000,
});

api.interceptors.request.use((config) => {
  const token = useAuth.getState().token;
  if (token) {
    config.headers.set("Authorization", `Bearer ${token}`);
  }
  return config;
});

let redirecting = false;

api.interceptors.response.use(
  (res) => res,
  (error: AxiosError) => {
    const status = error.response?.status;
    const url = error.config?.url ?? "";
    const isAuthCall = url.includes("/auth/login") || url.includes("/auth/pin-login") || url.includes("/auth/change-password");
    if (status === 401 && !isAuthCall && typeof window !== "undefined") {
      const { token, logout } = useAuth.getState();
      if (token) {
        logout();
        if (!redirecting && window.location.pathname.startsWith("/admin")) {
          redirecting = true;
          const next = encodeURIComponent(window.location.pathname + window.location.search);
          window.location.href = `/login?expired=1&next=${next}`;
        }
      }
    }
    return Promise.reject(error);
  },
);

/** Extract a human friendly error message from an API error */
export function getErrorMessage(error: unknown, fallback = "Something went wrong"): string {
  if (axios.isAxiosError(error)) {
    if (!error.response) return "Cannot reach the server. Is the API running?";
    const data = error.response.data as { message?: string | string[] } | undefined;
    const msg = data?.message;
    if (Array.isArray(msg)) return msg.join(", ");
    if (typeof msg === "string" && msg) return msg;
    if (error.response.status === 403) return "You don't have permission to do that";
    return error.message || fallback;
  }
  if (error instanceof Error) return error.message;
  return fallback;
}

/** Strip empty values from query params */
export function cleanParams<T extends Record<string, unknown>>(params: T): Partial<T> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === "" || v === "ALL") continue;
    out[k] = v;
  }
  return out as Partial<T>;
}

export async function uploadFile(file: File): Promise<{ url: string; filename: string }> {
  const form = new FormData();
  form.append("file", file);
  const { data } = await api.post<{ url: string; filename: string }>("/uploads", form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}
