/** The minimal transaction shape the year-in-review aggregation needs. */
export type YearInReviewTransaction = {
  id: string;
  date: Date;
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

/** A product, tag or store with its spending across the year. */
export type YearDetailsItem = {
  /** Product/tag id to link to; null for stores and unknown products. */
  id: string | null;
  name: string;
  amount: number;
  /** Units bought (products), entries (tags) or visits (stores). */
  count: number;
  /** Expenses per month, index 0-11. */
  monthly: number[];
};

/** Everything about a year: the Wrapped highlights plus every item's totals. */
export type YearDetails = {
  review: YearInReview;
  products: YearDetailsItem[];
  tags: YearDetailsItem[];
  stores: YearDetailsItem[];
};

export type YearDetailsKind = "products" | "tags" | "stores";

/** One counted entry of a transaction. */
export type YearItemPurchaseLine = {
  name: string;
  quantity: number;
  unitPrice: number;
  amount: number;
};

/** A transaction holding a year-overview item, with the entries counted for it. */
export type YearItemPurchase = {
  transactionId: string;
  /** YYYY-MM-DD */
  date: string;
  store: string | null;
  description: string | null;
  /** Sum of `items`: what the transaction added to the item's month. */
  amount: number;
  items: YearItemPurchaseLine[];
};
