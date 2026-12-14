"use client";

import { useMemo } from "react";
import { endOfDay, startOfDay, startOfMonth, endOfMonth, subDays, subMonths, startOfYear } from "date-fns";
import { CalendarRange } from "lucide-react";
import { cn, fromDateInput, toDateInput } from "@/lib/utils";
import { Select } from "./input";

export type RangePreset = "today" | "yesterday" | "7d" | "30d" | "90d" | "month" | "lastMonth" | "year" | "custom";

export interface DateRangeValue {
  preset: RangePreset;
  from: string; // YYYY-MM-DD
  to: string; // YYYY-MM-DD
}

export const PRESET_LABELS: Record<RangePreset, string> = {
  today: "Today",
  yesterday: "Yesterday",
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  "90d": "Last 90 days",
  month: "This month",
  lastMonth: "Last month",
  year: "This year",
  custom: "Custom range",
};

export function presetRange(preset: RangePreset, now = new Date()): { from: Date; to: Date } {
  switch (preset) {
    case "today":
      return { from: startOfDay(now), to: endOfDay(now) };
    case "yesterday": {
      const y = subDays(now, 1);
      return { from: startOfDay(y), to: endOfDay(y) };
    }
    case "7d":
      return { from: startOfDay(subDays(now, 6)), to: endOfDay(now) };
    case "30d":
      return { from: startOfDay(subDays(now, 29)), to: endOfDay(now) };
    case "90d":
      return { from: startOfDay(subDays(now, 89)), to: endOfDay(now) };
    case "month":
      return { from: startOfMonth(now), to: endOfDay(now) };
    case "lastMonth": {
      const m = subMonths(now, 1);
      return { from: startOfMonth(m), to: endOfMonth(m) };
    }
    case "year":
      return { from: startOfYear(now), to: endOfDay(now) };
    default:
      return { from: startOfDay(now), to: endOfDay(now) };
  }
}

export function makeRange(preset: RangePreset): DateRangeValue {
  const r = presetRange(preset);
  return { preset, from: toDateInput(r.from), to: toDateInput(r.to) };
}

/** Convert the picker value to ISO params for the API */
export function rangeToParams(v: DateRangeValue) {
  return {
    from: startOfDay(fromDateInput(v.from)).toISOString(),
    to: endOfDay(fromDateInput(v.to)).toISOString(),
  };
}

export function DateRangePicker({
  value,
  onChange,
  presets = ["today", "yesterday", "7d", "30d", "90d", "month", "lastMonth", "year", "custom"],
  className,
}: {
  value: DateRangeValue;
  onChange: (v: DateRangeValue) => void;
  presets?: RangePreset[];
  className?: string;
}) {
  const options = useMemo(() => presets.map((p) => ({ value: p, label: PRESET_LABELS[p] })), [presets]);
  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <div className="w-44">
        <Select
          aria-label="Date range preset"
          value={value.preset}
          onChange={(e) => {
            const p = e.target.value as RangePreset;
            onChange(p === "custom" ? { ...value, preset: "custom" } : makeRange(p));
          }}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </div>
      <div className="flex h-10 items-center gap-1.5 rounded-[10px] border border-border bg-surface px-3 text-sm">
        <CalendarRange className="h-4 w-4 text-muted" aria-hidden />
        <input
          type="date"
          aria-label="From date"
          value={value.from}
          max={value.to}
          onChange={(e) => e.target.value && onChange({ preset: "custom", from: e.target.value, to: value.to })}
          className="bg-transparent outline-none"
        />
        <span className="text-muted">→</span>
        <input
          type="date"
          aria-label="To date"
          value={value.to}
          min={value.from}
          onChange={(e) => e.target.value && onChange({ preset: "custom", from: value.from, to: e.target.value })}
          className="bg-transparent outline-none"
        />
      </div>
    </div>
  );
}
