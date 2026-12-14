"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

export function useDebounce<T>(value: T, delay = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return v;
}

/** Shared ticking clock (ms). Returns 0 during SSR. */
const subscribers = new Map<number, { set: Set<() => void>; timer: ReturnType<typeof setInterval> | null; now: number }>();
function getBucket(interval: number) {
  let b = subscribers.get(interval);
  if (!b) {
    b = { set: new Set(), timer: null, now: Date.now() };
    subscribers.set(interval, b);
  }
  return b;
}
export function useNow(interval = 1000) {
  return useSyncExternalStore(
    (cb) => {
      const b = getBucket(interval);
      b.set.add(cb);
      if (!b.timer) {
        b.now = Date.now();
        b.timer = setInterval(() => {
          b.now = Date.now();
          b.set.forEach((f) => f());
        }, interval);
      }
      return () => {
        b.set.delete(cb);
        if (b.set.size === 0 && b.timer) {
          clearInterval(b.timer);
          b.timer = null;
        }
      };
    },
    () => getBucket(interval).now,
    () => 0,
  );
}

export function useIsClient() {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}
