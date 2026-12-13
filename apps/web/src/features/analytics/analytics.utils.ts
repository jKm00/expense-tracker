import dayjs from "dayjs";
import { FullTransaction } from "@/features/transactions/transactions.models";
import { Tag } from "@/features/tags/tags.models";
import { ComparisonDelta } from "./analytics.models";

export type AnalyticsComparison = "average" | "month" | "year";

/** Months averaged by the default comparison, same as the report's "usual". */
export const AVERAGE_COMPARISON_MONTHS = 3;

/**
 * The months the selected month is compared with: the three before it
 * (default, averaged), the month before, or the same month last year.
 */
export function getComparisonMonths(
  year: number | undefined,
  month: number | undefined,
  comparison: AnalyticsComparison | undefined,
): Array<{ year: number; month: number }> {
  const selectedDate =
    year !== undefined && month !== undefined
      ? dayjs(new Date(year, month, 1))
      : dayjs().startOf("month");

  const dates =
    comparison === "year"
      ? [selectedDate.subtract(1, "year")]
      : comparison === "month"
        ? [selectedDate.subtract(1, "month")]
        : Array.from({ length: AVERAGE_COMPARISON_MONTHS }, (_, i) =>
            selectedDate.subtract(i + 1, "month"),
          );

  return dates.map((date) => ({ year: date.year(), month: date.month() }));
}

export function getComparisonLabel(months: Array<{ year: number; month: number }>) {
  if (months.length === 1) {
    const [{ year, month }] = months;
    return `Previous: ${dayjs(new Date(year, month, 1)).format("MMMM YYYY")}`;
  }
  return `Last ${months.length} months (avg)`;
}

export function calculateComparisonDelta(
  current: number,
  comparison: number,
  favorableDirection: "up" | "down",
): ComparisonDelta {
  const absolute = current - comparison;
  const percentage =
    comparison === 0 ? 0 : ((current - comparison) / Math.abs(comparison)) * 100;

  let direction: "up" | "down" | "neutral";
  if (absolute > 0) direction = "up";
  else if (absolute < 0) direction = "down";
  else direction = "neutral";

  const favorable =
    direction === "neutral"
      ? true
      : direction === favorableDirection;

  return {
    absolute,
    percentage,
    direction,
    favorable,
  };
}

export function filterTransactionsByTags(
  transactions: FullTransaction[],
  includeTags: Tag[],
  excludeTags: Tag[],
): FullTransaction[] {
  if (includeTags.length === 0 && excludeTags.length === 0) {
    return transactions;
  }

  const includeTagIds = new Set(includeTags.map((tag) => tag.id));
  const excludeTagIds = new Set(excludeTags.map((tag) => tag.id));

  return transactions
    .map((transaction) => {
      const filteredEntries = transaction.entries.filter((entry) => {
        const entryTagIds = getMergedEntryTags(entry).map((tag) => tag.id);

        if (
          excludeTagIds.size > 0 &&
          entryTagIds.some((tagId) => excludeTagIds.has(tagId))
        ) {
          return false;
        }

        if (
          includeTagIds.size > 0 &&
          !entryTagIds.some((tagId) => includeTagIds.has(tagId))
        ) {
          return false;
        }

        return true;
      });

      // Return transaction with filtered entries
      return {
        ...transaction,
        entries: filteredEntries,
      };
    })
    .filter((transaction) => transaction.entries.length > 0);
}

export function getMergedEntryTags<T extends Pick<Tag, "id"> = Tag>(entry: {
  products?: { tags?: T[] } | null;
  tags?: T[] | null;
}): T[] {
  const merged = new Map<string, T>();

  const productTags = entry.products?.tags ?? [];
  const directEntryTags = entry.tags ?? [];

  for (const tag of productTags) {
    merged.set(tag.id, tag);
  }

  for (const tag of directEntryTags) {
    merged.set(tag.id, tag);
  }

  return Array.from(merged.values());
}

/**
 * The analytics drill-down lives in the URL (`?focus=`) so the report and
 * other pages can link straight to it: `tag:<id>`, `product:<id>`,
 * `day:<n>` (selected month) or `compare-day:<n>` (comparison month).
 */
export type AnalyticsFocus =
  | { type: "tag" | "product"; id: string }
  | { type: "day"; day: number; series: "current" | "comparison" };

export function parseAnalyticsFocus(value: string | undefined): AnalyticsFocus | null {
  if (!value) return null;
  const separator = value.indexOf(":");
  if (separator === -1) return null;
  const kind = value.slice(0, separator);
  const rest = value.slice(separator + 1);
  if (!rest) return null;

  if (kind === "tag" || kind === "product") return { type: kind, id: rest };
  if (kind === "day" || kind === "compare-day") {
    const day = Number(rest);
    if (!Number.isInteger(day) || day < 1 || day > 31) return null;
    return { type: "day", day, series: kind === "day" ? "current" : "comparison" };
  }
  return null;
}

export function serializeAnalyticsFocus(focus: AnalyticsFocus): string {
  if (focus.type === "day") {
    return `${focus.series === "current" ? "day" : "compare-day"}:${focus.day}`;
  }
  return `${focus.type}:${focus.id}`;
}
