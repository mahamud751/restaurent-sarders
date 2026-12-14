"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { io, type Socket } from "socket.io-client";
import { useQueryClient } from "@tanstack/react-query";
import { SOCKET_URL } from "./api";
import { useAuth } from "@/store/auth";
import { useUi } from "@/store/ui";
import type { InventoryItem, Order, Reservation } from "./types";

type Listener = (event: string, payload: unknown) => void;
const listeners = new Set<Listener>();
let connected = false;
const connListeners = new Set<() => void>();

function setConnected(v: boolean) {
  connected = v;
  connListeners.forEach((l) => l());
}

/** Subscribe to raw realtime events (e.g. to play a sound) */
export function useRealtimeEvent(handler: Listener) {
  const ref = useRef(handler);
  useEffect(() => {
    ref.current = handler;
  });
  useEffect(() => {
    const l: Listener = (e, p) => ref.current(e, p);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
}

export function useSocketConnected() {
  return useSyncExternalStore(
    (cb) => {
      connListeners.add(cb);
      return () => connListeners.delete(cb);
    },
    () => connected,
    () => false,
  );
}

const EVENTS = ["order:created", "order:updated", "order:status", "table:updated", "reservation:created", "inventory:low"] as const;

/** Connects to the /realtime namespace and keeps react-query caches fresh. Mount once in the admin shell. */
export function useRealtime() {
  const token = useAuth((s) => s.token);
  const qc = useQueryClient();
  const push = useUi((s) => s.pushNotification);

  useEffect(() => {
    if (!token) return;
    const socket: Socket = io(`${SOCKET_URL}/realtime`, {
      auth: { token },
      transports: ["websocket", "polling"],
      reconnectionDelay: 2000,
    });
    socket.on("connect", () => setConnected(true));
    socket.on("disconnect", () => setConnected(false));
    socket.on("connect_error", () => setConnected(false));

    const invalidateOrders = () => {
      qc.invalidateQueries({ queryKey: ["orders"] });
      qc.invalidateQueries({ queryKey: ["reports"] });
      qc.invalidateQueries({ queryKey: ["tables"] });
    };

    for (const ev of EVENTS) {
      socket.on(ev, (payload: unknown) => {
        switch (ev) {
          case "order:created": {
            const o = payload as Order;
            invalidateOrders();
            push({
              kind: "order",
              title: `New order #${o?.orderNumber ?? ""}`,
              body: o?.table ? `Table ${o.table.name}` : o?.type?.replace("_", " ").toLowerCase(),
              href: "/admin/orders",
            });
            break;
          }
          case "order:updated":
          case "order:status": {
            invalidateOrders();
            const o = payload as { orderNumber?: number; status?: string };
            if (ev === "order:status" && o?.status === "READY") {
              push({ kind: "order", title: `Order #${o.orderNumber} is ready`, body: "Ready to serve", href: "/admin/kitchen" });
            }
            break;
          }
          case "table:updated":
            qc.invalidateQueries({ queryKey: ["tables"] });
            break;
          case "reservation:created": {
            const r = payload as Reservation;
            qc.invalidateQueries({ queryKey: ["reservations"] });
            qc.invalidateQueries({ queryKey: ["reports"] });
            push({
              kind: "reservation",
              title: "New reservation",
              body: r ? `${r.customerName} · party of ${r.partySize}` : undefined,
              href: "/admin/reservations",
            });
            break;
          }
          case "inventory:low": {
            const i = payload as InventoryItem;
            qc.invalidateQueries({ queryKey: ["inventory"] });
            push({ kind: "inventory", title: "Low stock", body: i?.name ? `${i.name} is running low` : undefined, href: "/admin/inventory" });
            break;
          }
        }
        listeners.forEach((l) => l(ev, payload));
      });
    }
    return () => {
      socket.disconnect();
      setConnected(false);
    };
  }, [token, qc, push]);
}
