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
});
