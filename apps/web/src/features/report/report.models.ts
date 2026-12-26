import type { LocalDateTime } from "@/utils/local-date-time";
import type { MonthScoreResult } from "../analytics/analytics.score";
import type { TransactionSource } from "../transactions/transactions.models";
import type { RecurringInterval } from "../recurring/recurring.models";
import type { insightKinds } from "./report.constants";

export type ReportPeriod = "month" | "year";

export type ReportItemKind = "products" | "tags" | "stores";

/** The minimal transaction shape the report aggregation needs. */
export type ReportTransaction = {
  id: string;
  date: LocalDateTime;
  store: string | null;
  description: string | null;
  source: TransactionSource;
  entries: {
    price: string;
    quantity: number;
    type: "income" | "expense";
    productId: string;
    products: { id: string; name: string; tags: { id: string; name: string }[] } | null;
    tags: { id: string; name: string }[];
  }[];
};

/** The minimal recurring shape the report needs for its recurring insights. */
export type ReportRecurring = {
  id: string;
  price: string;
  interval: RecurringInterval;
  type: "income" | "expense";
  start: Date;
  isActive: boolean;
  products: { id: string; name: string } | null;
};

export type ReportTotals = {
  expenses: number;
  income: number;
  net: number;
  savingsRate: number | null; // null without income
  fixedExpenses: number; // from recurring transactions
};

/** A tag or product whose spending moved noticeably from the baseline. */
export type ReportChange = {
  /** The item's key in `Report.products`/`Report.tags`. */
  key: string;
  name: string;
  amount: number;
  baselineAmount: number;
  change: number; // amount - baselineAmount
};

export type ReportInsightKind = (typeof insightKinds)[number];

/** An insight the user has seen enough of. It also hides later ones about the same subject. */
export type ReportDismissal = {
  kind: ReportInsightKind;
  /** What it's about: a store or date, a product or recurring id, or empty when the kind says it all. */
  subject: string;
  /** Display name of the subject, when the kind has one. */
  name: string | null;
};

/** Something worth acting on; the UI words it. */
export type ReportInsight = {
  /** What dismissing it saves. */
  dismissal: ReportDismissal;
} & (
  | {
      kind: "large-purchase";
      transactionId: string;
      store: string | null;
      date: string; // YYYY-MM-DD
      amount: number;
    }
  | { kind: "new-product"; key: string; name: string; amount: number }
  | {
      kind: "spending-spike";
      date: string; // YYYY-MM-DD
      amount: number;
      typicalDailyAmount: number;
    }
  | { kind: "untagged-spending"; amount: number; share: number }
  | {
      kind: "new-recurring";
      recurringId: string;
      name: string;
      monthlyAmount: number;
      yearlyAmount: number;
    }
);

/** Fun facts about the period: not actionable, but nice to know. */
export type ReportRecords = {
  biggestPurchase: { transactionId: string; store: string; date: string; amount: number } | null;
  biggestDay: { date: string; amount: number } | null;
  mostBought: { name: string; count: number; amount: number } | null;
  goToStore: { name: string; count: number; amount: number } | null;
  busiestWeekday: { weekday: number; count: number } | null; // 0 = Sunday
  longestNoSpendStreak: number; // days
};

/** One bar of the activity chart: a day (month report) or a month (year report). */
export type ReportActivityPoint = {
  /** Day of the month (1-31) or month (0-11). */
  key: number;
  expenses: number;
  income: number;
  /** Usual spending for the bar: an average day of the months before, or the same month last year. */
  usual: number | null;
};

/** A product, tag or store with its spending in the period. */
export type ReportItem = {
  /** Product/tag id to link to; null for stores and unknown products. */
  id: string | null;
  /** Stable key, see `getReportItemKey`. */
  key: string;
  name: string;
  amount: number;
  /** Units bought (products), entries (tags) or visits (stores). */
  count: number;
  share: number; // % of the period's expenses
  /** Usual amount over the same days; null without a baseline. */
  baselineAmount: number | null;
  /** Spending per bar of `Report.activity`: per day (month report) or month (year report). */
  series: number[];
  /** Top tags of a product, or top products of a tag or store, this period. */
  related: { name: string; amount: number }[];
};

export type Report = {
  period: ReportPeriod;
  year: number;
  /** 0-11 for a month report, null for a year report. */
  month: number | null;
  isCurrent: boolean; // the period is still running
  daysElapsed: number; // days of the period the report covers
  daysInPeriod: number;
  transactionCount: number;
  totals: ReportTotals;
  /**
   * The usual over the same days: the average of the previous months with
   * data (month report) or the previous year (year report).
   */
  baseline: ReportTotals | null;
  baselineMonthCount: number; // month report only, 0 for a year report
  /** Running period only: spending so far plus a usual rest. */
  projectedExpenses: number | null;
  /** Month report only. */
  score: MonthScoreResult | null;
  categoryChanges: ReportChange[];
  productChanges: ReportChange[];
  insights: ReportInsight[];
  /** Everything the user has dismissed, newest first. */
  dismissals: ReportDismissal[];
  records: ReportRecords;
  activity: ReportActivityPoint[];
  products: ReportItem[];
  tags: ReportItem[];
  stores: ReportItem[];
};

/** The explorer's lists, counting only the entries that pass its tag filter. */
export type ReportExplorerData = Pick<
  Report,
  "products" | "tags" | "stores" | "baseline"
> & {
  /** Spending that passes the filter. */
  expenses: number;
};

/** One counted entry of a transaction. */
export type ReportPurchaseLine = {
  name: string;
  quantity: number;
  unitPrice: number;
  amount: number;
};

/** A transaction holding an explorer item, with the entries counted for it. */
export type ReportPurchase = {
  transactionId: string;
  date: string; // YYYY-MM-DD
  store: string | null;
  description: string | null;
  /** Sum of `items`: what the transaction added to the item's month. */
  amount: number;
  items: ReportPurchaseLine[];
};
