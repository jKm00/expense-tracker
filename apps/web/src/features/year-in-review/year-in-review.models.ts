import type { LocalDateTime } from "@/utils/local-date-time";

/** The minimal transaction shape the year-in-review aggregation needs. */
export type YearInReviewTransaction = {
  id: string;
  date: LocalDateTime;
  store: string | null;
  description: string | null;
  entries: {
    price: string;
    quantity: number;
    type: "income" | "expense";
    products: { id: string; name: string; tags: { id: string; name: string }[] } | null;
    tags: { id: string; name: string }[];
  }[];
};

export type YearInReviewRankedItem = {
  name: string;
  amount: number;
  count: number;
};

export type YearInReviewMonth = {
  month: number; // 0-11
  expenses: number;
  income: number;
};

export type YearInReviewPersonality = {
  title: string;
  description: string;
};

export type YearInReview = {
  year: number;
  totalExpenses: number;
  totalIncome: number;
  netBalance: number;
  savingsRate: number;
  transactionCount: number;
  activeDays: number;
  itemsBought: number;
  monthly: YearInReviewMonth[];
  topMonth: YearInReviewMonth | null;
  quietestMonth: YearInReviewMonth | null;
  topProducts: YearInReviewRankedItem[];
  mostBoughtProduct: YearInReviewRankedItem | null;
  topStores: YearInReviewRankedItem[];
  topTags: YearInReviewRankedItem[];
  biggestTransaction: { store: string; date: string; amount: number } | null;
  biggestDay: { date: string; amount: number } | null;
  busiestWeekday: { weekday: number; count: number } | null;
  longestNoSpendStreak: number;
  personality: YearInReviewPersonality;
};

