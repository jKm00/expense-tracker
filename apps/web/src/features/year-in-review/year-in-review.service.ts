import dayjs from "dayjs";
import { ok } from "@/utils/result";
import { err } from "../logger/logger.result";
import { getLogger } from "../logger/logger.context";
import { transactionService } from "../transactions/transactions.service";
import { GetYearItemPurchasesDTO } from "./year-in-review.dtos";
import {
  YearDetails,
  YearDetailsItem,
  YearDetailsKind,
  YearItemPurchase,
  YearItemPurchaseLine,
  YearInReview,
  YearInReviewMonth,
  YearInReviewPersonality,
  YearInReviewRankedItem,
  YearInReviewTransaction,
} from "./year-in-review.models";
import { getAvailableReviewYear, getYearDetailsItemKey } from "./year-in-review.utils";

const TOP_LIMIT = 5;
const DAY_FORMAT = "YYYY-MM-DD";
const UNKNOWN_PRODUCT = "Unknown product";

async function getYearInReview(
  userId: string,
  year: number,
  now: Date = new Date(),
) {
  const logger = getLogger();
  logger.addAttrs({ yearInReviewAction: "getYearInReview", year });

  const availableYear = getAvailableReviewYear(now);
  if (availableYear === null || year > availableYear) {
    return err({
      reason: "YEAR_IN_REVIEW_UNAVAILABLE",
      message: `Year in review for ${year} is not available yet`,
    });
  }

  const [error, transactions] = await transactionService.getTransactionsForYear(
    userId,
    year,
  );
  if (error) {
    return err({
      reason: "YEAR_IN_REVIEW_DB_ERROR",
      message: `Failed to build year in review for user ${userId} in ${year}`,
    });
  }

  return ok(buildYearInReview(transactions, year));
}

/**
 * The Wrapped highlights plus every product, tag and store of the year. Unlike
 * the Wrapped story it isn't seasonal: any year up to the current one works.
 */
async function getYearDetails(
  userId: string,
  year: number,
  now: Date = new Date(),
) {
  const logger = getLogger();
  logger.addAttrs({ yearInReviewAction: "getYearDetails", year });

  if (year > now.getFullYear()) {
    return err({
      reason: "YEAR_DETAILS_FUTURE_YEAR",
      message: `Year details for ${year} are not available yet`,
    });
  }

  const [error, transactions] = await transactionService.getTransactionsForYear(
    userId,
    year,
  );
  if (error) {
    return err({
      reason: "YEAR_DETAILS_DB_ERROR",
      message: `Failed to build year details for user ${userId} in ${year}`,
    });
  }

  return ok(buildYearDetails(transactions, year, now));
}

/**
 * The purchases behind one bar of a year-overview item's monthly chart:
 * everything `buildYearDetails` counted for that item in that month.
 */
async function getYearItemPurchases(
  userId: string,
  { year, kind, itemKey, month }: GetYearItemPurchasesDTO,
  now: Date = new Date(),
) {
  const logger = getLogger();
  logger.addAttrs({ yearInReviewAction: "getYearItemPurchases", year, kind, month });

  if (year > now.getFullYear()) {
    return err({
      reason: "YEAR_ITEM_PURCHASES_FUTURE_YEAR",
      message: `Purchases for ${year} are not available yet`,
    });
  }

  const start = new Date(year, month, 1);
  const end = dayjs(start).endOf("month").toDate();
  const [error, transactions] = await transactionService.getTransactionsBetween(
    userId,
    start,
    end,
  );
  if (error) {
    return err({
      reason: "YEAR_ITEM_PURCHASES_DB_ERROR",
      message: `Failed to fetch purchases for user ${userId} in ${year}-${month + 1}`,
    });
  }

  return ok(buildYearItemPurchases(transactions, kind, itemKey, year, month));
}

/**
 * Pure filter of a month's transactions down to the ones holding the item,
 * oldest first. Each keeps the entries that were counted for the item: the
 * matching products or tagged entries, or every expense of a store visit.
 */
function buildYearItemPurchases(
  transactions: YearInReviewTransaction[],
  kind: YearDetailsKind,
  itemKey: string,
  year: number,
  month: number,
): YearItemPurchase[] {
  const purchases: YearItemPurchase[] = [];

  for (const transaction of transactions) {
    const date = dayjs(transaction.date);
    if (date.year() !== year || date.month() !== month) continue;

    const store = transaction.store?.trim() || null;
    if (kind === "stores" && (!store || getYearDetailsItemKey({ id: null, name: store }) !== itemKey)) {
      continue;
    }

    const items: YearItemPurchaseLine[] = [];
    for (const entry of transaction.entries) {
      if (entry.type === "income") continue;
      const product = entry.products;
      const matches =
        kind === "stores" ||
        (kind === "products"
          ? getProductKey(product) === itemKey
          : (entry.tags.length ? entry.tags : (product?.tags ?? [])).some(
              (tag) => tag.id === itemKey,
            ));
      if (!matches) continue;
      const unitPrice = Math.abs(Number(entry.price));
      items.push({
        name: product?.name ?? UNKNOWN_PRODUCT,
        quantity: entry.quantity,
        unitPrice,
        amount: unitPrice * entry.quantity,
      });
    }

    const amount = items.reduce((sum, item) => sum + item.amount, 0);
    // A store visit counts only when it spent something, like in the overview.
    if (items.length === 0 || (kind === "stores" && amount === 0)) continue;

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

/** Same key the year overview gives a product item. */
function getProductKey(product: { id: string } | null) {
  return getYearDetailsItemKey({ id: product?.id ?? null, name: UNKNOWN_PRODUCT });
}

type Tally = Map<string, YearInReviewRankedItem>;

function addToTally(tally: Tally, name: string, amount: number, count: number) {
  const current = tally.get(name) ?? { name, amount: 0, count: 0 };
  current.amount += amount;
  current.count += count;
  tally.set(name, current);
}

function topBy(
  tally: Tally,
  key: "amount" | "count",
  limit = TOP_LIMIT,
): YearInReviewRankedItem[] {
  return [...tally.values()]
    .sort((a, b) => b[key] - a[key] || b.amount - a.amount)
    .slice(0, limit);
}

/**
 * Pure aggregation of a year's transactions into "wrapped"-style stats.
 * `now` decides how far into the year the no-spend streak is counted.
 */
function buildYearInReview(
  transactions: YearInReviewTransaction[],
  year: number,
  now: Date = new Date(),
): YearInReview {
  const monthly: YearInReviewMonth[] = Array.from({ length: 12 }, (_, month) => ({
    month,
    expenses: 0,
    income: 0,
  }));
  const products: Tally = new Map();
  const stores: Tally = new Map();
  const tags: Tally = new Map();
  const spendByDay = new Map<string, number>();
  const activeDays = new Set<string>();
  const weekdayCounts = Array.from({ length: 7 }, () => 0);

  let totalExpenses = 0;
  let totalIncome = 0;
  let itemsBought = 0;
  let biggestTransaction: YearInReview["biggestTransaction"] = null;

  for (const transaction of transactions) {
    const date = dayjs(transaction.date);
    if (date.year() !== year) continue;

    const dayKey = date.format(DAY_FORMAT);
    activeDays.add(dayKey);
    weekdayCounts[date.day()] += 1;

    let transactionExpenses = 0;
    for (const entry of transaction.entries) {
      const amount = Math.abs(Number(entry.price)) * entry.quantity;

      if (entry.type === "income") {
        totalIncome += amount;
        monthly[date.month()].income += amount;
        continue;
      }

      transactionExpenses += amount;
      itemsBought += entry.quantity;
      addToTally(
        products,
        entry.products?.name ?? UNKNOWN_PRODUCT,
        amount,
        entry.quantity,
      );

      const entryTags = entry.tags.length
        ? entry.tags
        : (entry.products?.tags ?? []);
      for (const tag of entryTags) addToTally(tags, tag.name, amount, 1);
    }

    if (transactionExpenses === 0) continue;

    totalExpenses += transactionExpenses;
    monthly[date.month()].expenses += transactionExpenses;
    spendByDay.set(dayKey, (spendByDay.get(dayKey) ?? 0) + transactionExpenses);

    const store = transaction.store?.trim();
    if (store) addToTally(stores, store, transactionExpenses, 1);

    if (!biggestTransaction || transactionExpenses > biggestTransaction.amount) {
      biggestTransaction = {
        store: store || transaction.description || "Unknown store",
        date: dayKey,
        amount: transactionExpenses,
      };
    }
  }

  const monthsWithSpend = monthly.filter((m) => m.expenses > 0);
  const topMonth = monthsWithSpend.reduce<YearInReviewMonth | null>(
    (top, m) => (!top || m.expenses > top.expenses ? m : top),
    null,
  );
  const quietestMonth =
    monthsWithSpend.length > 1
      ? monthsWithSpend.reduce((low, m) => (m.expenses < low.expenses ? m : low))
      : null;

  let biggestDay: YearInReview["biggestDay"] = null;
  for (const [date, amount] of spendByDay) {
    if (!biggestDay || amount > biggestDay.amount) biggestDay = { date, amount };
  }

  const maxWeekdayCount = Math.max(...weekdayCounts);
  const busiestWeekday =
    maxWeekdayCount > 0
      ? { weekday: weekdayCounts.indexOf(maxWeekdayCount), count: maxWeekdayCount }
      : null;

  const savingsRate =
    totalIncome === 0 ? 0 : ((totalIncome - totalExpenses) / totalIncome) * 100;
  const topStores = topBy(stores, "count");
  const transactionCount = transactions.filter(
    (t) => dayjs(t.date).year() === year,
  ).length;

  return {
    year,
    totalExpenses,
    totalIncome,
    netBalance: totalIncome - totalExpenses,
    savingsRate,
    transactionCount,
    activeDays: activeDays.size,
    itemsBought,
    monthly,
    topMonth,
    quietestMonth,
    topProducts: topBy(products, "amount"),
    mostBoughtProduct: topBy(products, "count", 1)[0] ?? null,
    topStores,
    topTags: topBy(tags, "amount"),
    biggestTransaction,
    biggestDay,
    busiestWeekday,
    longestNoSpendStreak: getLongestNoSpendStreak(spendByDay, year, now),
    personality: getPersonality({
      savingsRate,
      totalIncome,
      transactionCount,
      itemsBought,
      spendDays: spendByDay.size,
      topStore: topStores[0],
    }),
  };
}

type DetailsTally = Map<string, YearDetailsItem>;

function addToDetailsTally(
  tally: DetailsTally,
  key: string,
  item: { id: string | null; name: string },
  month: number,
  amount: number,
  count: number,
) {
  const current =
    tally.get(key) ??
    { ...item, amount: 0, count: 0, monthly: Array.from({ length: 12 }, () => 0) };
  current.amount += amount;
  current.count += count;
  current.monthly[month] += amount;
  tally.set(key, current);
}

function sortedByAmount(tally: DetailsTally): YearDetailsItem[] {
  return [...tally.values()].sort(
    (a, b) => b.amount - a.amount || a.name.localeCompare(b.name),
  );
}

/**
 * Every product, tag and store with its yearly and monthly spending, counted
 * the same way as the Wrapped highlights (`buildYearInReview`).
 */
function buildYearDetails(
  transactions: YearInReviewTransaction[],
  year: number,
  now: Date = new Date(),
): YearDetails {
  const products: DetailsTally = new Map();
  const tags: DetailsTally = new Map();
  const stores: DetailsTally = new Map();

  for (const transaction of transactions) {
    const date = dayjs(transaction.date);
    if (date.year() !== year) continue;
    const month = date.month();

    let transactionExpenses = 0;
    for (const entry of transaction.entries) {
      if (entry.type === "income") continue;
      const amount = Math.abs(Number(entry.price)) * entry.quantity;
      transactionExpenses += amount;

      const product = entry.products;
      addToDetailsTally(
        products,
        product ? `id:${product.id}` : "unknown",
        { id: product?.id ?? null, name: product?.name ?? UNKNOWN_PRODUCT },
        month,
        amount,
        entry.quantity,
      );

      const entryTags = entry.tags.length ? entry.tags : (product?.tags ?? []);
      for (const tag of entryTags) {
        addToDetailsTally(tags, tag.id, tag, month, amount, 1);
      }
    }

    const store = transaction.store?.trim();
    if (store && transactionExpenses > 0) {
      addToDetailsTally(
        stores,
        store,
        { id: null, name: store },
        month,
        transactionExpenses,
        1,
      );
    }
  }

  return {
    review: buildYearInReview(transactions, year, now),
    products: sortedByAmount(products),
    tags: sortedByAmount(tags),
    stores: sortedByAmount(stores),
  };
}

function getLongestNoSpendStreak(
  spendByDay: Map<string, number>,
  year: number,
  now: Date,
): number {
  const start = dayjs(new Date(year, 0, 1));
  const yearEnd = start.endOf("year");
  const today = dayjs(now);
  if (today.isBefore(start)) return 0;
  const end = today.isBefore(yearEnd) ? today.startOf("day") : yearEnd;

  let longest = 0;
  let current = 0;
  for (let day = start; !day.isAfter(end); day = day.add(1, "day")) {
    if (spendByDay.has(day.format(DAY_FORMAT))) {
      current = 0;
    } else {
      current += 1;
      longest = Math.max(longest, current);
    }
  }
  return longest;
}

function getPersonality(stats: {
  savingsRate: number;
  totalIncome: number;
  transactionCount: number;
  itemsBought: number;
  spendDays: number;
  topStore: YearInReviewRankedItem | undefined;
}): YearInReviewPersonality {
  const { savingsRate, totalIncome, transactionCount, itemsBought, spendDays, topStore } =
    stats;

  if (transactionCount === 0) {
    return {
      title: "The Ghost",
      description: "Not a single transaction logged. Mysterious.",
    };
  }
  if (totalIncome > 0 && savingsRate >= 30) {
    return {
      title: "The Squirrel",
      description: "You stashed away a big chunk of what came in. Future you says thanks.",
    };
  }
  if (topStore && transactionCount >= 10 && topStore.count / transactionCount >= 0.35) {
    return {
      title: "The Regular",
      description: `${topStore.name} probably knows you by name at this point.`,
    };
  }
  if (itemsBought / transactionCount >= 8) {
    return {
      title: "The Stock-Up Pro",
      description: "Fewer trips, bigger hauls. Why go twice when you can go once?",
    };
  }
  if (spendDays >= 200) {
    return {
      title: "The Daily Dabbler",
      description: "A little something almost every day keeps life interesting.",
    };
  }
  return {
    title: "The Balanced One",
    description: "No wild swings, no drama. Steady as she goes.",
  };
}

export const yearInReviewService = {
  getYearInReview,
  buildYearInReview,
  getYearDetails,
  buildYearDetails,
  getYearItemPurchases,
  buildYearItemPurchases,
};
