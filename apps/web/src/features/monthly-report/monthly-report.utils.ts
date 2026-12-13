import dayjs from "dayjs";
import { formatAmountNoDecimals } from "@/utils/format";

export function formatMoney(value: number) {
  return `${formatAmountNoDecimals(value)} NOK`;
}

/** "November", or "November 2024" outside the current year. */
export function formatMonth(year: number, month: number, now: Date = new Date()) {
  const date = dayjs(new Date(year, month, 1));
  return date.year() === now.getFullYear() ? date.format("MMMM") : date.format("MMMM YYYY");
}

/** Percent change from `baseline`, or null when there's nothing to compare. */
export function percentChange(value: number, baseline: number | null | undefined) {
  if (baseline === null || baseline === undefined || baseline === 0) return null;
  return ((value - baseline) / baseline) * 100;
}

/** Changes this small read as "about the same". */
export const STEADY_PERCENT = 5;

export function ordinal(day: number) {
  const suffix =
    day % 100 >= 11 && day % 100 <= 13
      ? "th"
      : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[day % 10] ?? "th";
  return `${day}${suffix}`;
}
