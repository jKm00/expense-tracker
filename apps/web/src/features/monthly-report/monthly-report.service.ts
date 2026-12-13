import dayjs from "dayjs";
import { ok } from "@/utils/result";
import { err } from "../logger/logger.result";
import { getLogger } from "../logger/logger.context";
import { transactionService } from "../transactions/transactions.service";
import { analyticsService } from "../analytics/analytics.service";
import { getMergedEntryTags } from "../analytics/analytics.utils";
import {
  calculateAnalyticsMetrics,
  calculateFixedVariableMetrics,
} from "../analytics/analytics.calculations";
import { calculateMonthScore, MonthScoreInput } from "../analytics/analytics.score";
import {
  MonthlyReport,
  MonthlyReportCategory,
  MonthlyReportChange,
  MonthlyReportHighlight,
  MonthlyReportTotals,
  MonthlyReportTransaction,
} from "./monthly-report.models";

/** Previous months averaged into the "usual" the report compares against. */
const BASELINE_MONTHS = 3;
/** Months shown in the trend, the report's month included. */
const TREND_MONTHS = 6;
const LIST_LIMIT = 5;
const HIGHLIGHT_LIMIT = 3;
/** A change must clear both to count as one, so small wobbles stay out. */
const MIN_CHANGE_AMOUNT = 200;
const MIN_CHANGE_RATIO = 0.15;
const MIN_HIGHLIGHT_AMOUNT = 500;
/** A purchase this many times the median purchase stands out. */
const LARGE_PURCHASE_FACTOR = 3;
/** A day this many times the month's average day stands out. */
const SPIKE_FACTOR = 3;
const MIN_NO_SPEND_STREAK = 4;
const UNTAGGED_SHARE_THRESHOLD = 20;
const UNTAGGED = { id: "untagged", name: "Untagged" };

async function getMonthlyReport(
  userId: string,
  year: number,
  month: number,
  now: Date = new Date(),
) {
  getLogger().addAttrs({ monthlyReportAction: "getMonthlyReport", year, month });

  const monthStart = dayjs(new Date(year, month, 1));
  if (monthStart.isAfter(dayjs(now), "month")) {
    return err({
      reason: "MONTHLY_REPORT_FUTURE_MONTH",
      message: `The report for ${year}-${month + 1} is not available yet`,
    });
  }

  const [transactionsResult, preferencesResult] = await Promise.all([
    transactionService.getTransactionsBetween(
      userId,
      monthStart.subtract(TREND_MONTHS - 1, "month").toDate(),
      monthStart.endOf("month").toDate(),
    ),
    analyticsService.getPreferences(userId),
  ]);

  const [transactionsError, transactions] = transactionsResult;
  if (transactionsError) {
    return err({
      reason: "MONTHLY_REPORT_DB_ERROR",
      message: `Failed to build the monthly report for user ${userId} in ${year}-${month + 1}`,
    });
  }

  const [preferencesError, preferences] = preferencesResult;
  if (preferencesError) {
    return err({
      reason: "MONTHLY_REPORT_PREFERENCES_ERROR",
      message: `Failed to load analytics preferences for user ${userId}`,
    });
  }

  return ok(
    buildMonthlyReport({
      transactions,
      year,
      month,
      now,
      excludedTagIds: preferences.excludedTagIds,
      excludedProductIds: preferences.excludedProductIds,
    }),
  );
}

type Named = { id: string; name: string };

type ExpenseItem = {
  transactionId: string;
  offset: number; // months after the window start
  day: number;
  product: Named;
  tags: Named[];
  amount: number;
};

type Purchase = {
  transactionId: string;
  offset: number;
  day: number;
  date: string;
  store: string | null;
  amount: number;
  fixed: boolean;
};

type MonthBucket = {
  hasData: boolean;
  expenses: number;
  income: number;
  fixed: number;
  // The same days of the month as the report covers.
  comparable: { expenses: number; income: number; fixed: number };
  // The days after that, for the projection.
  restExpenses: number;
};

type Totals = Map<string, { name: string; amount: number }>;

type BuildMonthlyReportInput = {
  transactions: MonthlyReportTransaction[];
  year: number;
  month: number;
  now?: Date;
  excludedTagIds?: string[];
  excludedProductIds?: string[];
};

/**
 * Pure aggregation of the report month and the months before it into a
 * report. Insights come out as typed data; the UI words them.
 */
function buildMonthlyReport({
  transactions,
  year,
  month,
  now = new Date(),
  excludedTagIds = [],
  excludedProductIds = [],
}: BuildMonthlyReportInput): MonthlyReport {
  const monthStart = dayjs(new Date(year, month, 1));
  const windowStart = monthStart.subtract(TREND_MONTHS - 1, "month");
  const current = TREND_MONTHS - 1;
  const today = dayjs(now);
  const isCurrentMonth = today.isSame(monthStart, "month");
  const daysInMonth = monthStart.daysInMonth();
  const daysElapsed = isCurrentMonth ? today.date() : daysInMonth;
  // A running month is compared with the same days of earlier months.
  const isComparableDay = (day: number) => !isCurrentMonth || day <= daysElapsed;
  const excludedTags = new Set(excludedTagIds);
  const excludedProducts = new Set(excludedProductIds);

  const months: MonthBucket[] = Array.from({ length: TREND_MONTHS }, () => ({
    hasData: false,
    expenses: 0,
    income: 0,
    fixed: 0,
    comparable: { expenses: 0, income: 0, fixed: 0 },
    restExpenses: 0,
  }));
  const transactionsByMonth: MonthlyReportTransaction[][] = months.map(() => []);
  const items: ExpenseItem[] = [];
  const purchases: Purchase[] = [];
  let transactionCount = 0;

  for (const transaction of transactions) {
    const date = dayjs(transaction.date);
    const offset =
      (date.year() - windowStart.year()) * 12 + date.month() - windowStart.month();
    if (offset < 0 || offset >= TREND_MONTHS) continue;

    const day = date.date();
    const comparable = isComparableDay(day);
    const fixed = transaction.source === "recurring";
    const bucket = months[offset];
    bucket.hasData = true;
    transactionsByMonth[offset].push(transaction);
    if (offset === current) transactionCount += 1;

    let transactionExpenses = 0;
    for (const entry of transaction.entries) {
      const amount = Math.abs(Number(entry.price)) * entry.quantity;

      if (entry.type === "income") {
        bucket.income += amount;
        if (comparable) bucket.comparable.income += amount;
        continue;
      }

      transactionExpenses += amount;
      const tags = getMergedEntryTags(entry);
      items.push({
        transactionId: transaction.id,
        offset,
        day,
        product: {
          id: entry.products?.id ?? entry.productId,
          name: entry.products?.name ?? "Unknown product",
        },
        tags: tags.length ? tags.map(({ id, name }) => ({ id, name })) : [UNTAGGED],
        amount,
      });
    }

    if (transactionExpenses === 0) continue;

    bucket.expenses += transactionExpenses;
    if (fixed) bucket.fixed += transactionExpenses;
    if (comparable) {
      bucket.comparable.expenses += transactionExpenses;
      if (fixed) bucket.comparable.fixed += transactionExpenses;
    } else {
      bucket.restExpenses += transactionExpenses;
    }
    purchases.push({
      transactionId: transaction.id,
      offset,
      day,
      date: date.format("YYYY-MM-DD"),
      store: transaction.store?.trim() || transaction.description?.trim() || null,
      amount: transactionExpenses,
      fixed,
    });
  }

  const currentMonth = months[current];
  const totals = toTotals(currentMonth.expenses, currentMonth.income, currentMonth.fixed);

  const baselineOffsets = Array.from(
    { length: BASELINE_MONTHS },
    (_, i) => current - BASELINE_MONTHS + i,
  ).filter((offset) => months[offset].hasData);
  const baselineMonthCount = baselineOffsets.length;
  const average = (pick: (bucket: MonthBucket) => number) =>
    baselineOffsets.reduce((sum, offset) => sum + pick(months[offset]), 0) /
    baselineMonthCount;

  const baseline =
    baselineMonthCount === 0
      ? null
      : toTotals(
          average((m) => m.comparable.expenses),
          average((m) => m.comparable.income),
          average((m) => m.comparable.fixed),
        );
  const projectedExpenses =
    isCurrentMonth && daysElapsed < daysInMonth && baselineMonthCount > 0
      ? totals.expenses + average((m) => m.restExpenses)
      : null;

  const scoreInput = (offset: number): MonthScoreInput => {
    const date = windowStart.add(offset, "month");
    const monthTransactions = transactionsByMonth[offset];
    return {
      metrics: calculateAnalyticsMetrics(monthTransactions, date.month(), date.year()),
      fixedVariableMetrics: calculateFixedVariableMetrics(monthTransactions),
      month: date.month(),
      year: date.year(),
    };
  };
  const score = calculateMonthScore({
    current: scoreInput(current),
    comparisons: baselineOffsets.map(scoreInput),
  });

  const currentItems = items.filter((item) => item.offset === current);
  const baselineSet = new Set(baselineOffsets);
  const baselineItems = items.filter(
    (item) => baselineSet.has(item.offset) && isComparableDay(item.day),
  );
  const tagsOf = (item: ExpenseItem) =>
    item.tags.filter((tag) => !excludedTags.has(tag.id));
  const productOf = (item: ExpenseItem) =>
    excludedProducts.has(item.product.id) ? [] : [item.product];

  const currentTags = sumBy(currentItems, tagsOf);
  const baselineTags = sumBy(baselineItems, tagsOf);

  const topCategories: MonthlyReportCategory[] = sortByAmount(currentTags)
    .slice(0, LIST_LIMIT)
    .map(({ id, name, amount }) => ({
      id,
      name,
      amount,
      share: totals.expenses === 0 ? 0 : (amount / totals.expenses) * 100,
      baselineAmount:
        baselineMonthCount === 0
          ? null
          : (baselineTags.get(id)?.amount ?? 0) / baselineMonthCount,
    }));

  const currentProducts = sumBy(currentItems, productOf);

  return {
    year,
    month,
    isCurrentMonth,
    daysElapsed,
    daysInMonth,
    transactionCount,
    totals,
    score,
    baseline,
    baselineMonthCount,
    projectedExpenses,
    topCategories,
    categoryChanges: getChanges(currentTags, baselineTags, baselineMonthCount),
    productChanges: getChanges(
      currentProducts,
      sumBy(baselineItems, productOf),
      baselineMonthCount,
    ),
    highlights: getHighlights({
      purchases,
      items,
      currentProducts,
      untaggedAmount: excludedTags.has(UNTAGGED.id)
        ? 0
        : (currentTags.get(UNTAGGED.id)?.amount ?? 0),
      totals,
      current,
      daysElapsed,
      hasBaseline: baselineMonthCount > 0,
    }),
    trend: months.map((bucket, offset) => {
      const date = windowStart.add(offset, "month");
      return {
        year: date.year(),
        month: date.month(),
        expenses: bucket.expenses,
        income: bucket.income,
        isPartial: offset === current && isCurrentMonth && daysElapsed < daysInMonth,
      };
    }),
  };
}

function toTotals(expenses: number, income: number, fixed: number): MonthlyReportTotals {
  return {
    expenses,
    income,
    net: income - expenses,
    savingsRate: income === 0 ? null : ((income - expenses) / income) * 100,
    fixedExpenses: fixed,
    variableExpenses: expenses - fixed,
  };
}

function sumBy(items: ExpenseItem[], keys: (item: ExpenseItem) => Named[]): Totals {
  const totals: Totals = new Map();
  for (const item of items) {
    for (const { id, name } of keys(item)) {
      const total = totals.get(id) ?? { name, amount: 0 };
      total.amount += item.amount;
      totals.set(id, total);
    }
  }
  return totals;
}

function sortByAmount(totals: Totals) {
  return [...totals]
    .map(([id, { name, amount }]) => ({ id, name, amount }))
    .sort((a, b) => b.amount - a.amount);
}

/** The biggest moves from the baseline that clear both thresholds. */
function getChanges(
  current: Totals,
  baseline: Totals,
  baselineMonthCount: number,
): MonthlyReportChange[] {
  if (baselineMonthCount === 0) return [];

  const ids = new Set([...current.keys(), ...baseline.keys()]);
  const changes: MonthlyReportChange[] = [];
  for (const id of ids) {
    const amount = current.get(id)?.amount ?? 0;
    const baselineAmount = (baseline.get(id)?.amount ?? 0) / baselineMonthCount;
    const change = amount - baselineAmount;
    const isLarge = Math.abs(change) >= MIN_CHANGE_AMOUNT;
    const isRelevant =
      baselineAmount === 0 || Math.abs(change) / baselineAmount >= MIN_CHANGE_RATIO;
    if (!isLarge || !isRelevant) continue;

    const name = current.get(id)?.name ?? baseline.get(id)?.name ?? "Unknown";
    changes.push({ id, name, amount, baselineAmount, change });
  }

  return changes
    .sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
    .slice(0, LIST_LIMIT);
}

function getHighlights({
  purchases,
  items,
  currentProducts,
  untaggedAmount,
  totals,
  current,
  daysElapsed,
  hasBaseline,
}: {
  purchases: Purchase[];
  items: ExpenseItem[];
  currentProducts: Totals;
  untaggedAmount: number;
  totals: MonthlyReportTotals;
  current: number;
  daysElapsed: number;
  hasBaseline: boolean;
}): MonthlyReportHighlight[] {
  const highlights: MonthlyReportHighlight[] = [];
  // Recurring charges (rent, subscriptions) are expected, never a surprise.
  const oneOffs = purchases.filter((purchase) => !purchase.fixed);
  const currentOneOffs = oneOffs.filter((purchase) => purchase.offset === current);

  const largeThreshold = Math.max(
    MIN_HIGHLIGHT_AMOUNT,
    LARGE_PURCHASE_FACTOR * median(oneOffs.map((purchase) => purchase.amount)),
  );
  const largePurchases = currentOneOffs
    .filter((purchase) => purchase.amount >= largeThreshold)
    .sort((a, b) => b.amount - a.amount)
    .slice(0, HIGHLIGHT_LIMIT);
  for (const purchase of largePurchases) {
    highlights.push({
      kind: "large-purchase",
      transactionId: purchase.transactionId,
      store: purchase.store,
      date: purchase.date,
      amount: purchase.amount,
    });
  }

  const spendByDay = new Map<number, number>();
  for (const purchase of currentOneOffs) {
    spendByDay.set(purchase.day, (spendByDay.get(purchase.day) ?? 0) + purchase.amount);
  }
  const typicalDailyAmount =
    currentOneOffs.reduce((sum, purchase) => sum + purchase.amount, 0) / daysElapsed;
  const [spikeDay, spikeAmount] = [...spendByDay].reduce<[number, number]>(
    (top, day) => (day[1] > top[1] ? day : top),
    [0, 0],
  );
  const spikeIsOnePurchase = largePurchases.some((purchase) => purchase.day === spikeDay);
  if (
    spikeAmount >= MIN_HIGHLIGHT_AMOUNT &&
    spikeAmount >= SPIKE_FACTOR * typicalDailyAmount &&
    !spikeIsOnePurchase
  ) {
    highlights.push({
      kind: "spending-spike",
      day: spikeDay,
      amount: spikeAmount,
      typicalDailyAmount,
    });
  }

  // Without earlier months everything would look new.
  if (hasBaseline) {
    const boughtBefore = new Set(
      items.filter((item) => item.offset !== current).map((item) => item.product.id),
    );
    // A new product bought only in a big purchase is already shown by it.
    const largePurchaseIds = new Set(largePurchases.map((p) => p.transactionId));
    const boughtOutsideLargePurchases = new Set(
      items
        .filter(
          (item) =>
            item.offset === current && !largePurchaseIds.has(item.transactionId),
        )
        .map((item) => item.product.id),
    );
    const newProducts = sortByAmount(currentProducts)
      .filter(
        (product) =>
          !boughtBefore.has(product.id) &&
          boughtOutsideLargePurchases.has(product.id) &&
          product.amount >= MIN_CHANGE_AMOUNT,
      )
      .slice(0, HIGHLIGHT_LIMIT);
    for (const product of newProducts) {
      highlights.push({
        kind: "new-product",
        productId: product.id,
        name: product.name,
        amount: product.amount,
      });
    }
  }

  const spendDays = new Set(
    purchases.filter((purchase) => purchase.offset === current).map((p) => p.day),
  );
  if (spendDays.size > 0) {
    let streak = { days: 0, startDay: 0, endDay: 0 };
    let run = 0;
    for (let day = 1; day <= daysElapsed; day++) {
      run = spendDays.has(day) ? 0 : run + 1;
      if (run > streak.days) streak = { days: run, startDay: day - run + 1, endDay: day };
    }
    if (streak.days >= MIN_NO_SPEND_STREAK) {
      highlights.push({ kind: "no-spend-streak", ...streak });
    }
  }

  const untaggedShare = totals.expenses === 0 ? 0 : (untaggedAmount / totals.expenses) * 100;
  if (untaggedAmount >= MIN_CHANGE_AMOUNT && untaggedShare >= UNTAGGED_SHARE_THRESHOLD) {
    highlights.push({
      kind: "untagged-spending",
      amount: untaggedAmount,
      share: untaggedShare,
    });
  }

  return highlights;
}

function median(values: number[]) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[middle - 1] + sorted[middle]) / 2
    : sorted[middle];
}

export const monthlyReportService = {
  getMonthlyReport,
  buildMonthlyReport,
};
