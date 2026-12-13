import type { MonthScoreResult } from "../analytics/analytics.score";
import type { TransactionSource } from "../transactions/transactions.models";

/** The minimal transaction shape the monthly report aggregation needs. */
export type MonthlyReportTransaction = {
  id: string;
  date: Date;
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

export type MonthlyReportTotals = {
  expenses: number;
  income: number;
  net: number;
  savingsRate: number | null; // null without income
  fixedExpenses: number; // from recurring transactions
  variableExpenses: number;
};

/** A tag's share of the month's spending. */
export type MonthlyReportCategory = {
  id: string;
  name: string;
  amount: number;
  share: number; // % of the month's expenses
  baselineAmount: number | null; // null without a baseline
};

/** A tag or product whose spending moved noticeably from the baseline. */
export type MonthlyReportChange = {
  id: string;
  name: string;
  amount: number;
  baselineAmount: number;
  change: number; // amount - baselineAmount
};

export type MonthlyReportHighlight =
  | {
      kind: "large-purchase";
      transactionId: string;
      store: string | null;
      date: string; // YYYY-MM-DD
      amount: number;
    }
  | { kind: "new-product"; productId: string; name: string; amount: number }
  | { kind: "spending-spike"; day: number; amount: number; typicalDailyAmount: number }
  | { kind: "no-spend-streak"; days: number; startDay: number; endDay: number }
  | { kind: "untagged-spending"; amount: number; share: number };

export type MonthlyReportTrendPoint = {
  year: number;
  month: number; // 0-11
  expenses: number;
  income: number;
  isPartial: boolean; // the month is still running
};

export type MonthlyReport = {
  year: number;
  month: number; // 0-11
  isCurrentMonth: boolean;
  daysElapsed: number; // days of the month the report covers
  daysInMonth: number;
  transactionCount: number;
  totals: MonthlyReportTotals;
  /** Scored against the average score of the baseline months. */
  score: MonthScoreResult;
  /**
   * Average of the previous months that have data, over the same days of the
   * month as `totals` (so a running month compares like for like).
   */
  baseline: MonthlyReportTotals | null;
  baselineMonthCount: number;
  /** Running month only: spending so far plus a usual rest of the month. */
  projectedExpenses: number | null;
  topCategories: MonthlyReportCategory[];
  categoryChanges: MonthlyReportChange[];
  productChanges: MonthlyReportChange[];
  highlights: MonthlyReportHighlight[];
  trend: MonthlyReportTrendPoint[];
};
