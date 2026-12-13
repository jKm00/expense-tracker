import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  makeEntry,
  makeProduct,
  makeTag,
  makeTransaction,
} from "../__test-fixtures__";

vi.mock("../transactions/transactions.service", () => ({
  transactionService: {
    getTransactionsForYear: vi.fn(),
    getTransactionsBetween: vi.fn(),
  },
}));

import { yearInReviewService } from "./year-in-review.service";
import { transactionService } from "../transactions/transactions.service";

const mockTransactionService = vi.mocked(transactionService);

beforeEach(() => {
  vi.resetAllMocks();
});

function tx(
  date: string,
  store: string | null,
  entries: { name: string; price: number; quantity?: number; type?: "income" | "expense"; tags?: string[] }[],
) {
  return makeTransaction({
    id: `${date}-${store}`,
    date: new Date(`${date}T12:00:00`),
    store,
    entries: entries.map((e, i) =>
      makeEntry({
        id: `${date}-${i}`,
        price: String(e.price),
        quantity: e.quantity ?? 1,
        type: e.type ?? "expense",
        products: makeProduct({ id: e.name, name: e.name }),
        tags: (e.tags ?? []).map((name) => makeTag({ id: name, name })),
      }),
    ),
  }) as any;
}

const END_OF_2025 = new Date("2025-12-31T23:00:00");

describe("yearInReviewService", () => {
  describe("getYearInReview", () => {
    const DECEMBER = new Date("2025-12-10T12:00:00");

    it.each([
      ["outside December", 2025, new Date("2026-01-01T00:00:00")],
      ["for a future year", 2026, DECEMBER],
    ])("returns unavailable %s", async (_, year, now) => {
      const [error, data] = await yearInReviewService.getYearInReview("user-1", year, now);

      expect(data).toBeNull();
      expect(error?.reason).toBe("YEAR_IN_REVIEW_UNAVAILABLE");
      expect(mockTransactionService.getTransactionsForYear).not.toHaveBeenCalled();
    });

    it("returns an error when transactions cannot be fetched", async () => {
      mockTransactionService.getTransactionsForYear.mockResolvedValue([
        { reason: "TRANSACTION_DB_ERROR", message: "boom" },
        null,
      ] as any);

      const [error, data] = await yearInReviewService.getYearInReview("user-1", 2025, DECEMBER);

      expect(data).toBeNull();
      expect(error?.reason).toBe("YEAR_IN_REVIEW_DB_ERROR");
    });

    it("returns the computed review on success", async () => {
      mockTransactionService.getTransactionsForYear.mockResolvedValue([
        null,
        [tx("2025-03-01", "Shop", [{ name: "Milk", price: 20 }])],
      ] as any);

      const [error, data] = await yearInReviewService.getYearInReview("user-1", 2025, DECEMBER);

      expect(error).toBeNull();
      expect(data?.totalExpenses).toBe(20);
      expect(mockTransactionService.getTransactionsForYear).toHaveBeenCalledWith(
        "user-1",
        2025,
      );
    });
  });

  describe("buildYearInReview", () => {
    it("handles an empty year", () => {
      const review = yearInReviewService.buildYearInReview([], 2025, END_OF_2025);

      expect(review.totalExpenses).toBe(0);
      expect(review.topMonth).toBeNull();
      expect(review.biggestTransaction).toBeNull();
      expect(review.busiestWeekday).toBeNull();
      expect(review.longestNoSpendStreak).toBe(365);
      expect(review.personality.title).toBe("The Ghost");
    });

    it("sums totals, savings and monthly breakdown", () => {
      const review = yearInReviewService.buildYearInReview(
        [
          tx("2025-01-10", "Shop", [{ name: "Milk", price: 10, quantity: 3 }]),
          tx("2025-01-25", null, [{ name: "Salary", price: 1000, type: "income" }]),
          tx("2025-06-02", "Shop", [{ name: "Bread", price: 40 }]),
        ],
        2025,
        END_OF_2025,
      );

      expect(review.totalExpenses).toBe(70);
      expect(review.totalIncome).toBe(1000);
      expect(review.netBalance).toBe(930);
      expect(review.savingsRate).toBeCloseTo(93);
      expect(review.itemsBought).toBe(4);
      expect(review.transactionCount).toBe(3);
      expect(review.monthly[0]).toEqual({ month: 0, expenses: 30, income: 1000 });
      expect(review.topMonth?.month).toBe(5);
      expect(review.quietestMonth?.month).toBe(0);
    });

    it("ranks products by spend and finds the most bought one", () => {
      const review = yearInReviewService.buildYearInReview(
        [
          tx("2025-02-01", "A", [
            { name: "Coffee", price: 5, quantity: 10 },
            { name: "TV", price: 500 },
          ]),
          tx("2025-02-02", "A", [{ name: "Coffee", price: 5, quantity: 4 }]),
        ],
        2025,
        END_OF_2025,
      );

      expect(review.topProducts.map((p) => p.name)).toEqual(["TV", "Coffee"]);
      expect(review.mostBoughtProduct).toEqual({ name: "Coffee", amount: 70, count: 14 });
    });

    it("ranks stores by visits and finds the biggest transaction and day", () => {
      const review = yearInReviewService.buildYearInReview(
        [
          tx("2025-04-01", "Corner", [{ name: "Gum", price: 2 }]),
          tx("2025-04-02", "Corner", [{ name: "Gum", price: 2 }]),
          tx("2025-04-03", "Mall", [{ name: "Shoes", price: 120 }]),
          tx("2025-04-03", "Cafe", [{ name: "Latte", price: 50 }]),
        ],
        2025,
        END_OF_2025,
      );

      expect(review.topStores[0]).toEqual({ name: "Corner", amount: 4, count: 2 });
      expect(review.biggestTransaction).toEqual({
        store: "Mall",
        date: "2025-04-03",
        amount: 120,
      });
      expect(review.biggestDay).toEqual({ date: "2025-04-03", amount: 170 });
      expect(review.busiestWeekday).toEqual({ weekday: 4, count: 2 }); // Thursday
    });

    it("uses entry tags, falling back to product tags", () => {
      const withProductTag = tx("2025-05-01", "S", [{ name: "Apple", price: 30 }]);
      withProductTag.entries[0].products.tags = [makeTag({ name: "Food" })];

      const review = yearInReviewService.buildYearInReview(
        [withProductTag, tx("2025-05-02", "S", [{ name: "Beer", price: 50, tags: ["Fun"] }])],
        2025,
        END_OF_2025,
      );

      expect(review.topTags).toEqual([
        { name: "Fun", amount: 50, count: 1 },
        { name: "Food", amount: 30, count: 1 },
      ]);
    });

    it("counts the longest no-spend streak only up to today", () => {
      const review = yearInReviewService.buildYearInReview(
        [
          tx("2025-01-01", "S", [{ name: "X", price: 1 }]),
          tx("2025-01-12", "S", [{ name: "X", price: 1 }]),
        ],
        2025,
        new Date("2025-01-15T10:00:00"),
      );

      // Jan 2–11 = 10 days; Jan 13–15 = 3 days
      expect(review.longestNoSpendStreak).toBe(10);
    });

    it("ignores transactions outside the year", () => {
      const review = yearInReviewService.buildYearInReview(
        [tx("2024-12-31", "S", [{ name: "X", price: 99 }])],
        2025,
        END_OF_2025,
      );

      expect(review.totalExpenses).toBe(0);
      expect(review.transactionCount).toBe(0);
    });

    it("labels a high saver as The Squirrel", () => {
      const review = yearInReviewService.buildYearInReview(
        [
          tx("2025-01-01", null, [{ name: "Salary", price: 1000, type: "income" }]),
          tx("2025-01-02", "S", [{ name: "X", price: 100 }]),
        ],
        2025,
        END_OF_2025,
      );

      expect(review.personality.title).toBe("The Squirrel");
    });
  });
  describe("getYearDetails", () => {
    const NOW = new Date("2025-06-10T12:00:00");

    it("returns an error for a future year", async () => {
      const [error, data] = await yearInReviewService.getYearDetails("user-1", 2026, NOW);

      expect(data).toBeNull();
      expect(error?.reason).toBe("YEAR_DETAILS_FUTURE_YEAR");
      expect(mockTransactionService.getTransactionsForYear).not.toHaveBeenCalled();
    });

    it("returns an error when transactions cannot be fetched", async () => {
      mockTransactionService.getTransactionsForYear.mockResolvedValue([
        { reason: "TRANSACTION_DB_ERROR", message: "boom" },
        null,
      ] as any);

      const [error, data] = await yearInReviewService.getYearDetails("user-1", 2025, NOW);

      expect(data).toBeNull();
      expect(error?.reason).toBe("YEAR_DETAILS_DB_ERROR");
    });

    it("works outside December, for past and current years", async () => {
      mockTransactionService.getTransactionsForYear.mockResolvedValue([
        null,
        [tx("2024-03-01", "Shop", [{ name: "Milk", price: 20 }])],
      ] as any);

      const [error, data] = await yearInReviewService.getYearDetails("user-1", 2024, NOW);

      expect(error).toBeNull();
      expect(data?.review.totalExpenses).toBe(20);
      expect(data?.products).toHaveLength(1);
      expect(mockTransactionService.getTransactionsForYear).toHaveBeenCalledWith(
        "user-1",
        2024,
      );
    });
  });

  describe("buildYearDetails", () => {
    it("lists every product with yearly and monthly totals, sorted by spend", () => {
      const details = yearInReviewService.buildYearDetails(
        [
          tx("2025-01-05", "Shop", [
            { name: "Monster", price: 25, quantity: 2 },
            { name: "Bread", price: 30 },
          ]),
          tx("2025-03-10", "Shop", [{ name: "Monster", price: 25 }]),
          tx("2025-03-11", null, [{ name: "Salary", price: 1000, type: "income" }]),
        ],
        2025,
        END_OF_2025,
      );

      expect(details.products.map((p) => p.name)).toEqual(["Monster", "Bread"]);
      const monster = details.products[0];
      expect(monster).toMatchObject({ id: "Monster", amount: 75, count: 3 });
      expect(monster.monthly[0]).toBe(50);
      expect(monster.monthly[2]).toBe(25);
      expect(monster.monthly.reduce((a, b) => a + b, 0)).toBe(75);
    });

    it("sums a tag across products, falling back to product tags", () => {
      const latte = tx("2025-02-01", "Cafe", [{ name: "Latte", price: 40 }]);
      latte.entries[0].products.tags = [makeTag({ id: "coffee", name: "Coffee" })];
      const beans = tx("2025-02-03", "Shop", [{ name: "Beans", price: 100, tags: ["coffee"] }]);
      beans.entries[0].tags[0].name = "Coffee";

      const details = yearInReviewService.buildYearDetails([latte, beans], 2025, END_OF_2025);

      expect(details.tags).toHaveLength(1);
      expect(details.tags[0]).toMatchObject({ id: "coffee", name: "Coffee", amount: 140, count: 2 });
      expect(details.tags[0].monthly[1]).toBe(140);
    });

    it("tallies stores by visit and skips income-only transactions", () => {
      const details = yearInReviewService.buildYearDetails(
        [
          tx("2025-04-01", "Corner", [{ name: "Gum", price: 2 }]),
          tx("2025-05-01", " Corner ", [{ name: "Gum", price: 3 }]),
          tx("2025-05-02", "Employer", [{ name: "Salary", price: 500, type: "income" }]),
        ],
        2025,
        END_OF_2025,
      );

      expect(details.stores).toHaveLength(1);
      expect(details.stores[0]).toMatchObject({ id: null, name: "Corner", amount: 5, count: 2 });
    });

    it("groups entries without a product as unknown and ignores other years", () => {
      const noProduct = tx("2025-07-01", "S", [{ name: "X", price: 10 }]);
      noProduct.entries[0].products = null;

      const details = yearInReviewService.buildYearDetails(
        [noProduct, tx("2024-12-31", "S", [{ name: "Old", price: 99 }])],
        2025,
        END_OF_2025,
      );

      expect(details.products).toEqual([
        expect.objectContaining({ id: null, name: "Unknown product", amount: 10 }),
      ]);
      expect(details.review.totalExpenses).toBe(10);
    });
  });

  describe("getYearItemPurchases", () => {
    const query = { year: 2025, kind: "products" as const, itemKey: "Milk", month: 2 };

    it("returns an error for a future year", async () => {
      const [error, data] = await yearInReviewService.getYearItemPurchases(
        "user-1",
        { ...query, year: 2026 },
        END_OF_2025,
      );

      expect(data).toBeNull();
      expect(error?.reason).toBe("YEAR_ITEM_PURCHASES_FUTURE_YEAR");
      expect(mockTransactionService.getTransactionsBetween).not.toHaveBeenCalled();
    });

    it("returns an error when transactions cannot be fetched", async () => {
      mockTransactionService.getTransactionsBetween.mockResolvedValue([
        { reason: "TRANSACTION_DB_ERROR", message: "boom" },
        null,
      ] as any);

      const [error, data] = await yearInReviewService.getYearItemPurchases(
        "user-1",
        query,
        END_OF_2025,
      );

      expect(data).toBeNull();
      expect(error?.reason).toBe("YEAR_ITEM_PURCHASES_DB_ERROR");
    });

    it("fetches only the requested month", async () => {
      mockTransactionService.getTransactionsBetween.mockResolvedValue([
        null,
        [tx("2025-03-04", "Shop", [{ name: "Milk", price: 20, quantity: 2 }])],
      ] as any);

      const [error, data] = await yearInReviewService.getYearItemPurchases(
        "user-1",
        query,
        END_OF_2025,
      );

      expect(error).toBeNull();
      expect(data).toHaveLength(1);
      const [, start, end] = mockTransactionService.getTransactionsBetween.mock.calls[0];
      expect(start).toEqual(new Date(2025, 2, 1));
      expect(end.getMonth()).toBe(2);
      expect(end.getDate()).toBe(31);
    });
  });

  describe("buildYearItemPurchases", () => {
    const transactions = [
      tx("2025-03-20", "Rema", [
        { name: "Milk", price: 20, quantity: 2, tags: ["dairy"] },
        { name: "Bread", price: 35 },
        { name: "Cheese", price: 60, tags: ["dairy"] },
        { name: "Refund", price: 50, type: "income" },
      ]),
      tx("2025-03-02", " Kiwi ", [{ name: "Milk", price: 18, tags: ["dairy"] }]),
      tx("2025-04-01", "Rema", [{ name: "Milk", price: 99 }]),
    ];

    it("lists the transactions with a product in the month, oldest first", () => {
      const purchases = yearInReviewService.buildYearItemPurchases(
        transactions,
        "products",
        "Milk",
        2025,
        2,
      );

      expect(purchases).toEqual([
        {
          transactionId: "2025-03-02- Kiwi ",
          date: "2025-03-02",
          store: "Kiwi",
          description: null,
          amount: 18,
          items: [{ name: "Milk", quantity: 1, unitPrice: 18, amount: 18 }],
        },
        {
          transactionId: "2025-03-20-Rema",
          date: "2025-03-20",
          store: "Rema",
          description: null,
          amount: 40,
          items: [{ name: "Milk", quantity: 2, unitPrice: 20, amount: 40 }],
        },
      ]);
    });

    it("groups a tag's entries by transaction", () => {
      const purchases = yearInReviewService.buildYearItemPurchases(
        transactions,
        "tags",
        "dairy",
        2025,
        2,
      );

      expect(
        purchases.map((p) => [p.date, p.amount, p.items.map((item) => item.name)]),
      ).toEqual([
        ["2025-03-02", 18, ["Milk"]],
        ["2025-03-20", 100, ["Milk", "Cheese"]],
      ]);
    });

    it("falls back to the product's tags when the entry has none", () => {
      const purchases = yearInReviewService.buildYearItemPurchases(
        [
          makeTransaction({
            id: "t1",
            date: new Date("2025-03-05T12:00:00"),
            entries: [
              makeEntry({
                price: "10",
                quantity: 1,
                type: "expense",
                tags: [],
                products: makeProduct({ id: "p1", name: "Cheese", tags: [makeTag({ id: "dairy" })] }),
              }),
            ],
          }) as any,
        ],
        "tags",
        "dairy",
        2025,
        2,
      );

      expect(purchases.flatMap((p) => p.items.map((item) => item.name))).toEqual(["Cheese"]);
    });

    it("lists a store's visits with every expense in them", () => {
      const purchases = yearInReviewService.buildYearItemPurchases(
        transactions,
        "stores",
        "name:Rema",
        2025,
        2,
      );

      expect(purchases).toHaveLength(1);
      expect(purchases[0].transactionId).toBe("2025-03-20-Rema");
      expect(purchases[0].amount).toBe(135);
      expect(purchases[0].items.map((item) => item.name)).toEqual(["Milk", "Bread", "Cheese"]);
    });

    it("matches unknown products by the overview's key", () => {
      const purchases = yearInReviewService.buildYearItemPurchases(
        [
          makeTransaction({
            id: "t1",
            date: new Date("2025-03-05T12:00:00"),
            entries: [makeEntry({ price: "10", quantity: 1, type: "expense", products: null, tags: [] })],
          }) as any,
        ],
        "products",
        "name:Unknown product",
        2025,
        2,
      );

      expect(purchases.flatMap((p) => p.items.map((item) => item.name))).toEqual([
        "Unknown product",
      ]);
    });
  });
});
