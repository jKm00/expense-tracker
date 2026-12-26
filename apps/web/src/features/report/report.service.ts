import dayjs, { type Dayjs } from "dayjs";
import { toLocalDateTime } from "@/utils/local-date-time";
import { ok } from "@/utils/result";
import { err } from "../logger/logger.result";
import { getLogger } from "../logger/logger.context";
import { transactionService } from "../transactions/transactions.service";
import { recurringService } from "../recurring/recurring.service";
import { getMergedEntryTags } from "../analytics/analytics.utils";
import {
  calculateAnalyticsMetrics,
  calculateFixedVariableMetrics,
} from "../analytics/analytics.calculations";
import { calculateMonthScore, MonthScoreInput } from "../analytics/analytics.score";
import {
  DismissInsightDTO,
  GetReportDTO,
  GetReportExplorerDTO,
  GetReportPurchasesDTO,
  ReportTagFilter,
  RestoreInsightDTO,
} from "./report.dtos";
import { reportRepo } from "./report.repo";
import { normalizeName } from "@/utils/normalize-name";
import {
  Report,
  ReportActivityPoint,
  ReportChange,
  ReportDismissal,
  ReportExplorerData,
  ReportInsight,
  ReportInsightKind,
  ReportItem,
  ReportItemKind,
  ReportPeriod,
  ReportPurchase,
  ReportPurchaseLine,
  ReportRecords,
  ReportRecurring,
  ReportTotals,
  ReportTransaction,
} from "./report.models";
import { UNTAGGED_KEY, getReportItemKey } from "./report.utils";

/** Earlier months averaged into a month report's "usual". */
const BASELINE_MONTHS = 3;
/** Months loaded for a month report, so "new" means not bought in the year before. */
const HISTORY_MONTHS = 12;
const CHANGE_LIMIT = 5;
const RELATED_LIMIT = 5;
const INSIGHT_LIMIT = 3;
/** A change must clear both to count as one, so small wobbles stay out. */
const MIN_CHANGE_AMOUNT = 200;
const MIN_CHANGE_RATIO = 0.15;
const MIN_INSIGHT_AMOUNT = 500;
/** A purchase this many times the median purchase stands out. */
const LARGE_PURCHASE_FACTOR = 3;
/** A day this many times the period's average day stands out. */
const SPIKE_FACTOR = 3;
const UNTAGGED_SHARE_THRESHOLD = 20;
const DAY_FORMAT = "YYYY-MM-DD";
const UNKNOWN_PRODUCT = "Unknown product";
const UNTAGGED_NAME = "Untagged";

async function getReport(
  userId: string,
  { period, year, month }: GetReportDTO,
  now: Date = new Date(),
) {
  getLogger().addAttrs({ reportAction: "getReport", period, year, month });

  const periodStart = getPeriodStart(period, year, month);
  if (periodStart.isAfter(dayjs(now), period)) {
    return err({
      reason: "REPORT_FUTURE_PERIOD",
      message: `The report for ${period} ${year}-${month + 1} is not available yet`,
    });
  }

  const windowStart =
    period === "month"
      ? periodStart.subtract(HISTORY_MONTHS - 1, "month")
      : periodStart.subtract(1, "year");

  const [transactionsResult, recurringsResult, dismissalsResult] = await Promise.all([
    transactionService.getTransactionsBetween(
      userId,
      toLocalDateTime(windowStart),
      toLocalDateTime(periodStart.add(1, period)),
    ),
    recurringService.getRecurrings(userId),
    getDismissals(userId),
  ]);

  const [transactionsError, transactions] = transactionsResult;
  if (transactionsError) {
    return err({
      reason: "REPORT_DB_ERROR",
      message: `Failed to build the ${period} report for user ${userId} in ${year}-${month + 1}`,
    });
  }

  const [recurringsError, recurrings] = recurringsResult;
  if (recurringsError) {
    return err({
      reason: "REPORT_RECURRING_ERROR",
      message: `Failed to load recurring items for user ${userId}`,
    });
  }

  const [dismissalsError, dismissals] = dismissalsResult;
  if (dismissalsError) {
    return err(dismissalsError);
  }

  return ok(buildReport({ transactions, recurrings, dismissals, period, year, month, now }));
}

async function getDismissals(userId: string) {
  try {
    return ok(await reportRepo.getDismissals(userId));
  } catch (error) {
    return err({
      reason: "REPORT_DISMISSALS_ERROR",
      message: `Failed to load dismissed insights for user ${userId}`,
    });
  }
}

async function dismissInsight(userId: string, dismissal: DismissInsightDTO) {
  getLogger().addAttrs({ reportAction: "dismissInsight", insightKind: dismissal.kind });

  try {
    await reportRepo.saveDismissal(userId, dismissal);
    return ok({ success: true as const });
  } catch (error) {
    return err({
      reason: "REPORT_DISMISS_ERROR",
      message: `Failed to dismiss a ${dismissal.kind} insight for user ${userId}`,
    });
  }
}

async function restoreInsight(userId: string, dismissal: RestoreInsightDTO) {
  getLogger().addAttrs({ reportAction: "restoreInsight", insightKind: dismissal.kind });

  try {
    await reportRepo.removeDismissal(userId, dismissal);
    return ok({ success: true as const });
  } catch (error) {
    return err({
      reason: "REPORT_RESTORE_ERROR",
      message: `Failed to restore a ${dismissal.kind} insight for user ${userId}`,
    });
  }
}

/** The explorer's lists for a period, narrowed down by tags. */
async function getReportExplorer(
  userId: string,
  { period, year, month, ...filter }: GetReportExplorerDTO,
  now: Date = new Date(),
) {
  getLogger().addAttrs({ reportAction: "getReportExplorer", period, year, month });

  const periodStart = getPeriodStart(period, year, month);
  if (periodStart.isAfter(dayjs(now), period)) {
    return err({
      reason: "REPORT_EXPLORER_FUTURE_PERIOD",
      message: `The report for ${period} ${year}-${month + 1} is not available yet`,
    });
  }

  const [error, transactions] = await transactionService.getTransactionsBetween(
    userId,
    toLocalDateTime(periodStart.subtract(period === "month" ? BASELINE_MONTHS : 1, period)),
    toLocalDateTime(periodStart.add(1, period)),
  );
  if (error) {
    return err({
      reason: "REPORT_EXPLORER_DB_ERROR",
      message: `Failed to filter the ${period} report for user ${userId} in ${year}-${month + 1}`,
    });
  }

  const { products, tags, stores, baseline, totals } = buildReport({
    transactions: filterEntriesByTags(transactions, filter),
    period,
    year,
    month,
    now,
  });
  return ok<ReportExplorerData>({
    products,
    tags,
    stores,
    baseline,
    expenses: totals.expenses,
  });
}

/**
 * Keeps the entries that pass the filter. Transactions left without any stay
 * in, so a month where nothing matched still counts towards the usual.
 */
function filterEntriesByTags(
  transactions: ReportTransaction[],
  filter: ReportTagFilter,
): ReportTransaction[] {
  return transactions.map((transaction) => ({
    ...transaction,
    entries: transaction.entries.filter((entry) => matchesTagFilter(entry, filter)),
  }));
}

function matchesTagFilter(
  entry: ReportTransaction["entries"][number],
  { withTags = [], withoutTags = [] }: ReportTagFilter,
) {
  const keys = new Set(getTagRefs(entry).map((tag) => tag.key));
  return withTags.every((id) => keys.has(id)) && !withoutTags.some((id) => keys.has(id));
}

/**
 * The transactions behind a chart bar: everything spent on a day or in a
 * month, optionally only what was counted for one explorer item.
 */
async function getReportPurchases(
  userId: string,
  input: GetReportPurchasesDTO,
  now: Date = new Date(),
) {
  const { year, month, day, kind } = input;
  getLogger().addAttrs({ reportAction: "getReportPurchases", year, month, day, kind });

  const start = dayjs(new Date(year, month, day ?? 1));
  if (start.isAfter(dayjs(now), "day")) {
    return err({
      reason: "REPORT_PURCHASES_FUTURE_PERIOD",
      message: `Purchases for ${start.format(DAY_FORMAT)} are not available yet`,
    });
  }

  const end = start.add(1, day === undefined ? "month" : "day");
  const [error, transactions] = await transactionService.getTransactionsBetween(
    userId,
    toLocalDateTime(start),
    toLocalDateTime(end),
  );
  if (error) {
    return err({
      reason: "REPORT_PURCHASES_DB_ERROR",
      message: `Failed to fetch purchases for user ${userId} from ${start.format(DAY_FORMAT)}`,
    });
  }

  return ok(buildReportPurchases(transactions, input));
}

function getPeriodStart(period: ReportPeriod, year: number, month: number) {
  return period === "month" ? dayjs(new Date(year, month, 1)) : dayjs(new Date(year, 0, 1));
}

/** Months from `from` to `to`. */
function monthDiff(from: Dayjs, to: Dayjs) {
  return (to.year() - from.year()) * 12 + to.month() - from.month();
}

function getProductKey(entry: ReportTransaction["entries"][number]) {
  return entry.products?.id ?? entry.productId;
}

function getTagRefs(entry: ReportTransaction["entries"][number]) {
  const tags = getMergedEntryTags(entry);
  return tags.length
    ? tags.map(({ id, name }) => ({ key: id, id: id as string | null, name }))
    : [{ key: UNTAGGED_KEY, id: null, name: UNTAGGED_NAME }];
}

function getStoreName(transaction: ReportTransaction) {
  return transaction.store?.trim() || null;
}

type ItemRef = { key: string; id: string | null; name: string };

type ItemTally = Map<
  string,
  ItemRef & {
    amount: number;
    count: number;
    baseline: number;
    series: number[];
    related: Map<string, number>;
  }
>;

function tallyItem(
  tally: ItemTally,
  slots: number,
  ref: ItemRef,
  amount: number,
  count: number,
  /** `slot`: the activity bar (day or month) the spending lands in, -1 outside the period. */
  target: { current: boolean; baseline: boolean; slot: number },
  /** What else the spending was on (tags of a product, products of a tag or store), with amounts. */
  related: [string, number][],
) {
  const item =
    tally.get(ref.key) ??
    {
      ...ref,
      amount: 0,
      count: 0,
      baseline: 0,
      series: Array.from({ length: slots }, () => 0),
      related: new Map<string, number>(),
    };
  if (target.current) {
    item.amount += amount;
    item.count += count;
    for (const [name, value] of related) item.related.set(name, (item.related.get(name) ?? 0) + value);
  }
  if (target.baseline) item.baseline += amount;
  if (target.slot >= 0) item.series[target.slot] += amount;
  tally.set(ref.key, item);
}

type Purchase = {
  transactionId: string;
  date: Dayjs;
  store: string | null;
  amount: number;
  fixed: boolean;
  current: boolean;
};

type PeriodBucket = {
  hasData: boolean;
  comparable: { expenses: number; income: number; fixed: number };
  // Spending after the compared days, for the projection.
  restExpenses: number;
  transactions: ReportTransaction[];
};

type BuildReportInput = {
  transactions: ReportTransaction[];
  recurrings?: ReportRecurring[];
  dismissals?: ReportDismissal[];
  period: ReportPeriod;
  year: number;
  month: number;
  now?: Date;
};

/**
 * Pure aggregation of the report period and the periods before it. Insights
 * come out as typed data; the UI words them.
 */
function buildReport({
  transactions,
  recurrings = [],
  dismissals = [],
  period,
  year,
  month,
  now = new Date(),
}: BuildReportInput): Report {
  const isMonth = period === "month";
  const periodStart = getPeriodStart(period, year, month);
  const periodEnd = periodStart.endOf(period);
  const today = dayjs(now);
  const isCurrent = today.isSame(periodStart, period);
  const daysInPeriod = periodEnd.diff(periodStart, "day") + 1;
  const daysElapsed = isCurrent ? today.diff(periodStart, "day") + 1 : daysInPeriod;
  const baselineCount = isMonth ? BASELINE_MONTHS : 1;

  // Position within a period, so a running period compares like for like.
  const position = (date: Dayjs) => (isMonth ? date.date() : date.month() * 32 + date.date());
  const elapsedPosition = isCurrent ? position(today) : Infinity;
  // 0 is the report period, 1 the one before it, and so on.
  const periodIndex = (date: Dayjs) =>
    isMonth ? monthDiff(date, periodStart) : periodStart.year() - date.year();

  const buckets: PeriodBucket[] = Array.from({ length: baselineCount + 1 }, () => ({
    hasData: false,
    comparable: { expenses: 0, income: 0, fixed: 0 },
    restExpenses: 0,
    transactions: [],
  }));

  const products: ItemTally = new Map();
  const tags: ItemTally = new Map();
  const stores: ItemTally = new Map();
  const purchases: Purchase[] = [];
  const totals = { expenses: 0, income: 0, fixed: 0 };
  // One bar per day (month report) or month (year report).
  const slots = isMonth ? daysInPeriod : 12;
  const activity = Array.from({ length: slots }, () => ({
    expenses: 0,
    income: 0,
  }));
  const productsBoughtBefore = new Set<string>();
  // Product -> the report period's transactions it was bought in.
  const productTransactions = new Map<string, Set<string>>();
  let transactionCount = 0;

  for (const transaction of transactions) {
    const date = dayjs(transaction.date);
    const index = periodIndex(date);
    const current = index === 0;
    if (index < 0) continue;
    const bucket = buckets[index];
    const comparable = position(date) <= elapsedPosition;
    const isBaseline = index > 0 && index <= baselineCount && comparable;
    if (bucket) {
      bucket.hasData = true;
      bucket.transactions.push(transaction);
    }
    if (current) transactionCount += 1;
    const slot = current ? (isMonth ? date.date() - 1 : date.month()) : -1;
    const target = { current, baseline: isBaseline, slot };
    const fixed = transaction.source === "recurring";
    const activityPoint = current ? activity[slot] : null;

    const store = getStoreName(transaction);
    const storeRef = store
      ? { key: getReportItemKey({ id: null, name: store }), id: null, name: store }
      : null;

    let transactionExpenses = 0;
    const boughtHere: [string, number][] = [];
    for (const entry of transaction.entries) {
      const amount = Math.abs(Number(entry.price)) * entry.quantity;

      if (entry.type === "income") {
        if (current) totals.income += amount;
        if (bucket && comparable) bucket.comparable.income += amount;
        if (activityPoint) activityPoint.income += amount;
        continue;
      }

      transactionExpenses += amount;
      const productKey = getProductKey(entry);
      const productName = entry.products?.name ?? UNKNOWN_PRODUCT;
      const tagRefs = getTagRefs(entry);
      tallyItem(
        products,
        slots,
        { key: productKey, id: productKey, name: productName },
        amount,
        entry.quantity,
        target,
        tagRefs.map((tag) => [tag.name, amount]),
      );
      if (!current) productsBoughtBefore.add(productKey);
      else {
        const ids = productTransactions.get(productKey) ?? new Set();
        ids.add(transaction.id);
        productTransactions.set(productKey, ids);
      }

      for (const tag of tagRefs) tallyItem(tags, slots, tag, amount, 1, target, [[productName, amount]]);
      boughtHere.push([productName, amount]);
    }

    if (transactionExpenses === 0) continue;

    if (storeRef) tallyItem(stores, slots, storeRef, transactionExpenses, 1, target, boughtHere);

    if (current) {
      totals.expenses += transactionExpenses;
      if (fixed) totals.fixed += transactionExpenses;
      activityPoint!.expenses += transactionExpenses;
    }
    if (bucket) {
      if (comparable) {
        bucket.comparable.expenses += transactionExpenses;
        if (fixed) bucket.comparable.fixed += transactionExpenses;
      } else {
        bucket.restExpenses += transactionExpenses;
      }
    }
    purchases.push({
      transactionId: transaction.id,
      date,
      store: store || transaction.description?.trim() || null,
      amount: transactionExpenses,
      fixed,
      current,
    });
  }

  const reportTotals = toTotals(totals.expenses, totals.income, totals.fixed);

  const baselineIndexes = buckets
    .map((bucket, index) => (index > 0 && bucket.hasData ? index : -1))
    .filter((index) => index > 0);
  const baselinePeriods = baselineIndexes.length;
  const average = (pick: (bucket: PeriodBucket) => number) =>
    baselineIndexes.reduce((sum, index) => sum + pick(buckets[index]), 0) / baselinePeriods;

  const baseline =
    baselinePeriods === 0
      ? null
      : toTotals(
          average((b) => b.comparable.expenses),
          average((b) => b.comparable.income),
          average((b) => b.comparable.fixed),
        );
  const projectedExpenses =
    isCurrent && daysElapsed < daysInPeriod && baselinePeriods > 0
      ? reportTotals.expenses + average((b) => b.restExpenses)
      : null;

  const toItems = (tally: ItemTally): ReportItem[] =>
    [...tally.values()]
      // Items that dropped to nothing stay listed, so a drop can be explored.
      .filter((item) => item.amount > 0 || item.baseline > 0)
      .map(({ baseline: baselineSum, related, ...item }) => ({
        ...item,
        related: [...related]
          .map(([name, amount]) => ({ name, amount }))
          .sort((a, b) => b.amount - a.amount)
          .slice(0, RELATED_LIMIT),
        share: reportTotals.expenses === 0 ? 0 : (item.amount / reportTotals.expenses) * 100,
        baselineAmount: baselinePeriods === 0 ? null : baselineSum / baselinePeriods,
      }))
      .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name));

  const productItems = toItems(products);
  const tagItems = toItems(tags);

  return {
    period,
    year,
    month: isMonth ? month : null,
    isCurrent,
    daysElapsed,
    daysInPeriod,
    transactionCount,
    totals: reportTotals,
    baseline,
    baselineMonthCount: isMonth ? baselinePeriods : 0,
    projectedExpenses,
    score: isMonth ? getScore(buckets, baselineIndexes, periodStart) : null,
    categoryChanges: getChanges(tags, baselinePeriods),
    productChanges: getChanges(products, baselinePeriods),
    insights: getInsights({
      purchases,
      productItems,
      productsBoughtBefore,
      productTransactions,
      untagged: tagItems.find((item) => item.key === UNTAGGED_KEY),
      recurrings,
      dismissals,
      totals: reportTotals,
      daysElapsed,
      hasBaseline: baselinePeriods > 0,
      periodStart,
      periodEnd: isCurrent ? today : periodEnd,
    }),
    dismissals,
    records: getRecords({
      purchases: purchases.filter((purchase) => purchase.current),
      productItems,
      storeItems: toItems(stores),
      periodStart,
      daysElapsed,
    }),
    activity: activity.map((point, i): ReportActivityPoint => ({
      key: isMonth ? i + 1 : i,
      ...point,
      usual: getUsual(isMonth, i, baselineIndexes, buckets, periodStart, average),
    })),
    products: productItems,
    tags: tagItems,
    stores: toItems(stores),
  };
}

/**
 * Month report: the usual day, from the full months of the baseline. Year
 * report: the same month of the previous year.
 */
function getUsual(
  isMonth: boolean,
  index: number,
  baselineIndexes: number[],
  buckets: PeriodBucket[],
  periodStart: Dayjs,
  average: (pick: (bucket: PeriodBucket) => number) => number,
): number | null {
  if (baselineIndexes.length === 0) return null;
  if (isMonth) {
    const days = baselineIndexes.reduce(
      (sum, i) => sum + periodStart.subtract(i, "month").daysInMonth(),
      0,
    );
    const expenses = average((b) => b.comparable.expenses + b.restExpenses);
    return (expenses * baselineIndexes.length) / days;
  }
  return buckets[1].transactions
    .filter((t) => dayjs(t.date).month() === index)
    .reduce((sum, t) => sum + expenseTotal(t), 0);
}

function expenseTotal(transaction: ReportTransaction) {
  return transaction.entries
    .filter((entry) => entry.type === "expense")
    .reduce((sum, entry) => sum + Math.abs(Number(entry.price)) * entry.quantity, 0);
}

function getScore(buckets: PeriodBucket[], baselineIndexes: number[], periodStart: Dayjs) {
  const scoreInput = (index: number): MonthScoreInput => {
    const date = periodStart.subtract(index, "month");
    const monthTransactions = buckets[index].transactions;
    return {
      metrics: calculateAnalyticsMetrics(monthTransactions, date.month(), date.year()),
      fixedVariableMetrics: calculateFixedVariableMetrics(monthTransactions),
      month: date.month(),
      year: date.year(),
    };
  };
  return calculateMonthScore({
    current: scoreInput(0),
    comparisons: baselineIndexes.map(scoreInput),
  });
}

function toTotals(expenses: number, income: number, fixed: number): ReportTotals {
  return {
    expenses,
    income,
    net: income - expenses,
    savingsRate: income === 0 ? null : ((income - expenses) / income) * 100,
    fixedExpenses: fixed,
  };
}

/** The biggest moves from the baseline that clear both thresholds. */
function getChanges(tally: ItemTally, baselinePeriods: number): ReportChange[] {
  if (baselinePeriods === 0) return [];

  const changes: ReportChange[] = [];
  for (const item of tally.values()) {
    const baselineAmount = item.baseline / baselinePeriods;
    const change = item.amount - baselineAmount;
    const isLarge = Math.abs(change) >= MIN_CHANGE_AMOUNT;
    const isRelevant =
      baselineAmount === 0 || Math.abs(change) / baselineAmount >= MIN_CHANGE_RATIO;
    if (!isLarge || !isRelevant) continue;
    changes.push({ key: item.key, name: item.name, amount: item.amount, baselineAmount, change });
  }

  return changes
    .sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
    .slice(0, CHANGE_LIMIT);
}

function getInsights({
  purchases,
  productItems,
  productsBoughtBefore,
  productTransactions,
  untagged,
  recurrings,
  dismissals,
  totals,
  daysElapsed,
  hasBaseline,
  periodStart,
  periodEnd,
}: {
  purchases: Purchase[];
  productItems: ReportItem[];
  productsBoughtBefore: Set<string>;
  productTransactions: Map<string, Set<string>>;
  untagged: ReportItem | undefined;
  recurrings: ReportRecurring[];
  dismissals: ReportDismissal[];
  totals: ReportTotals;
  daysElapsed: number;
  hasBaseline: boolean;
  periodStart: Dayjs;
  periodEnd: Dayjs;
}): ReportInsight[] {
  const insights: ReportInsight[] = [];
  const dismissed = new Set(dismissals.map(({ kind, subject }) => `${kind}:${subject}`));
  const isDismissed = (kind: ReportInsightKind, subject: string) =>
    dismissed.has(`${kind}:${subject}`);
  // Recurring charges (rent, subscriptions) are expected, never a surprise.
  const oneOffs = purchases.filter((purchase) => !purchase.fixed);
  const currentOneOffs = oneOffs.filter((purchase) => purchase.current);

  const largeThreshold = Math.max(
    MIN_INSIGHT_AMOUNT,
    LARGE_PURCHASE_FACTOR * median(oneOffs.map((purchase) => purchase.amount)),
  );
  const isLarge = (purchase: Purchase) => purchase.amount >= largeThreshold;
  // Dismissed big purchases are expected too, so they can't make a busy day or a new product.
  const isExpected = (purchase: Purchase) =>
    isLarge(purchase) && isDismissed("large-purchase", getLargePurchaseSubject(purchase));
  const surprises = currentOneOffs.filter((purchase) => !isExpected(purchase));
  const largePurchases = surprises
    .filter(isLarge)
    .sort((a, b) => b.amount - a.amount)
    .slice(0, INSIGHT_LIMIT);
  for (const purchase of largePurchases) {
    insights.push({
      kind: "large-purchase",
      dismissal: {
        kind: "large-purchase",
        subject: getLargePurchaseSubject(purchase),
        name: purchase.store,
      },
      transactionId: purchase.transactionId,
      store: purchase.store,
      date: purchase.date.format(DAY_FORMAT),
      amount: purchase.amount,
    });
  }

  const spendByDay = new Map<string, number>();
  for (const purchase of surprises) {
    const day = purchase.date.format(DAY_FORMAT);
    spendByDay.set(day, (spendByDay.get(day) ?? 0) + purchase.amount);
  }
  const typicalDailyAmount =
    surprises.reduce((sum, purchase) => sum + purchase.amount, 0) / daysElapsed;
  const [spikeDay, spikeAmount] = [...spendByDay]
    .filter(([day]) => !isDismissed("spending-spike", day))
    .reduce<[string, number]>(
    (top, day) => (day[1] > top[1] ? day : top),
    ["", 0],
  );
  const spikeIsOnePurchase = largePurchases.some(
    (purchase) => purchase.date.format(DAY_FORMAT) === spikeDay,
  );
  if (
    spikeAmount >= MIN_INSIGHT_AMOUNT &&
    spikeAmount >= SPIKE_FACTOR * typicalDailyAmount &&
    !spikeIsOnePurchase
  ) {
    insights.push({
      kind: "spending-spike",
      dismissal: { kind: "spending-spike", subject: spikeDay, name: null },
      date: spikeDay,
      amount: spikeAmount,
      typicalDailyAmount,
    });
  }

  // Without earlier periods everything would look new.
  if (hasBaseline) {
    // A new product bought only in a big purchase is already shown by it.
    const largeIds = new Set(
      [...largePurchases, ...currentOneOffs.filter(isExpected)].map(
        (purchase) => purchase.transactionId,
      ),
    );
    const newProducts = productItems
      .filter(
        (product) =>
          !productsBoughtBefore.has(product.key) &&
          !isDismissed("new-product", product.key) &&
          [...(productTransactions.get(product.key) ?? [])].some((id) => !largeIds.has(id)) &&
          product.amount >= MIN_CHANGE_AMOUNT,
      )
      .slice(0, INSIGHT_LIMIT);
    for (const product of newProducts) {
      insights.push({
        kind: "new-product",
        dismissal: { kind: "new-product", subject: product.key, name: product.name },
        key: product.key,
        name: product.name,
        amount: product.amount,
      });
    }
  }

  const newRecurrings = recurrings
    .filter((recurring) => {
      const start = dayjs(recurring.start);
      return (
        recurring.isActive &&
        recurring.type === "expense" &&
        !isDismissed("new-recurring", recurring.id) &&
        !start.isBefore(periodStart) &&
        !start.isAfter(periodEnd)
      );
    })
    .map((recurring) => {
      const monthlyAmount = toMonthlyAmount(recurring);
      const name = recurring.products?.name ?? UNKNOWN_PRODUCT;
      return {
        kind: "new-recurring" as const,
        dismissal: { kind: "new-recurring" as const, subject: recurring.id, name },
        recurringId: recurring.id,
        name,
        monthlyAmount,
        yearlyAmount: monthlyAmount * 12,
      };
    })
    .sort((a, b) => b.monthlyAmount - a.monthlyAmount)
    .slice(0, INSIGHT_LIMIT);
  insights.push(...newRecurrings);

  const untaggedAmount = untagged?.amount ?? 0;
  const untaggedShare = totals.expenses === 0 ? 0 : (untaggedAmount / totals.expenses) * 100;
  if (
    untaggedAmount >= MIN_CHANGE_AMOUNT &&
    untaggedShare >= UNTAGGED_SHARE_THRESHOLD &&
    !isDismissed("untagged-spending", "")
  ) {
    insights.push({
      kind: "untagged-spending",
      dismissal: { kind: "untagged-spending", subject: "", name: null },
      amount: untaggedAmount,
      share: untaggedShare,
    });
  }

  return insights;
}

/**
 * The place, so dismissing the house loan also covers next month's payment.
 * Without one only this transaction can be recognized.
 */
function getLargePurchaseSubject(purchase: Purchase) {
  return (purchase.store && normalizeName(purchase.store)) || purchase.transactionId;
}

function toMonthlyAmount(recurring: ReportRecurring) {
  const amount = Math.abs(Number(recurring.price));
  switch (recurring.interval) {
    case "weekly":
      return amount * (52 / 12);
    case "yearly":
      return amount / 12;
    case "monthly":
    default:
      return amount;
  }
}

function getRecords({
  purchases,
  productItems,
  storeItems,
  periodStart,
  daysElapsed,
}: {
  purchases: Purchase[];
  productItems: ReportItem[];
  storeItems: ReportItem[];
  periodStart: Dayjs;
  daysElapsed: number;
}): ReportRecords {
  const biggest = purchases.reduce<Purchase | null>(
    (top, purchase) => (!top || purchase.amount > top.amount ? purchase : top),
    null,
  );

  const spendByDay = new Map<string, number>();
  const weekdayCounts = Array.from({ length: 7 }, () => 0);
  for (const purchase of purchases) {
    const day = purchase.date.format(DAY_FORMAT);
    spendByDay.set(day, (spendByDay.get(day) ?? 0) + purchase.amount);
    weekdayCounts[purchase.date.day()] += 1;
  }
  const biggestDay = [...spendByDay].reduce<{ date: string; amount: number } | null>(
    (top, [date, amount]) => (!top || amount > top.amount ? { date, amount } : top),
    null,
  );

  const mostBought = [...productItems].sort((a, b) => b.count - a.count || b.amount - a.amount)[0];
  const goToStore = [...storeItems].sort((a, b) => b.count - a.count || b.amount - a.amount)[0];
  const maxWeekday = Math.max(...weekdayCounts);

  let longestNoSpendStreak = 0;
  if (spendByDay.size > 0) {
    let run = 0;
    for (let i = 0; i < daysElapsed; i++) {
      run = spendByDay.has(periodStart.add(i, "day").format(DAY_FORMAT)) ? 0 : run + 1;
      longestNoSpendStreak = Math.max(longestNoSpendStreak, run);
    }
  }

  return {
    biggestPurchase: biggest
      ? {
          transactionId: biggest.transactionId,
          store: biggest.store ?? "Unknown store",
          date: biggest.date.format(DAY_FORMAT),
          amount: biggest.amount,
        }
      : null,
    biggestDay,
    mostBought: mostBought
      ? { name: mostBought.name, count: mostBought.count, amount: mostBought.amount }
      : null,
    goToStore: goToStore
      ? { name: goToStore.name, count: goToStore.count, amount: goToStore.amount }
      : null,
    busiestWeekday:
      maxWeekday > 0 ? { weekday: weekdayCounts.indexOf(maxWeekday), count: maxWeekday } : null,
    longestNoSpendStreak,
  };
}

function median(values: number[]) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle];
}

/**
 * Pure filter of transactions down to the ones on the day or in the month,
 * oldest first. With an item, each keeps only the entries counted for it:
 * the product, the tagged entries, or every expense of a store visit.
 */
function buildReportPurchases(
  transactions: ReportTransaction[],
  { year, month, day, kind, itemKey, withTags, withoutTags }: GetReportPurchasesDTO,
): ReportPurchase[] {
  const purchases: ReportPurchase[] = [];

  for (const transaction of transactions) {
    const date = dayjs(transaction.date);
    if (date.year() !== year || date.month() !== month) continue;
    if (day !== undefined && date.date() !== day) continue;

    const store = getStoreName(transaction);
    if (
      kind === "stores" &&
      (!store || getReportItemKey({ id: null, name: store }) !== itemKey)
    ) {
      continue;
    }

    const items: ReportPurchaseLine[] = [];
    for (const entry of transaction.entries) {
      if (entry.type === "income") continue;
      if (!matchesItem(entry, kind, itemKey)) continue;
      if (!matchesTagFilter(entry, { withTags, withoutTags })) continue;
      const unitPrice = Math.abs(Number(entry.price));
      items.push({
        name: entry.products?.name ?? UNKNOWN_PRODUCT,
        quantity: entry.quantity,
        unitPrice,
        amount: unitPrice * entry.quantity,
      });
    }

    const amount = items.reduce((sum, item) => sum + item.amount, 0);
    // Only transactions that spent something, like in the report.
    if (items.length === 0 || amount === 0) continue;

    purchases.push({
      transactionId: transaction.id,
      date: date.format(DAY_FORMAT),
      store,
      description: transaction.description?.trim() || null,
      amount,
      items,
    });
  }

  return purchases.sort((a, b) => a.date.localeCompare(b.date));
}

function matchesItem(
  entry: ReportTransaction["entries"][number],
  kind: ReportItemKind | undefined,
  itemKey: string | undefined,
) {
  switch (kind) {
    case undefined:
    case "stores":
      return true;
    case "products":
      return getProductKey(entry) === itemKey;
    case "tags":
      return getTagRefs(entry).some((tag) => tag.key === itemKey);
  }
}

export const reportService = {
  getReport,
  getReportExplorer,
  dismissInsight,
  restoreInsight,
  buildReport,
  getReportPurchases,
  buildReportPurchases,
};
