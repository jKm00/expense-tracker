import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  makeEntry,
  makeProduct,
  makeTag,
  makeTransaction,
} from "../__test-fixtures__";

vi.mock("../transactions/transactions.service", () => ({
  transactionService: {
    getTransactionsBetween: vi.fn(),
  },
}));

vi.mock("../analytics/analytics.service", () => ({
  analyticsService: {
    getPreferences: vi.fn(),
  },
}));

import { monthlyReportService } from "./monthly-report.service";
import { transactionService } from "../transactions/transactions.service";
import { analyticsService } from "../analytics/analytics.service";

const mockTransactionService = vi.mocked(transactionService);
const mockAnalyticsService = vi.mocked(analyticsService);

beforeEach(() => {
  vi.resetAllMocks();
});

type EntryInput = {
  name: string;
  price: number;
  quantity?: number;
  type?: "income" | "expense";
  tags?: string[];
};

let txCounter = 0;
function tx(
  date: string,
  entries: EntryInput[],
  options: { store?: string | null; source?: string } = {},
) {
  txCounter += 1;
  const id = `tx-${txCounter}`;
  return makeTransaction({
    id,
    date: new Date(`${date}T12:00:00`),
    store: options.store ?? "Store",
    source: options.source ?? "manual",
    entries: entries.map((e, i) =>
      makeEntry({
        id: `${id}-${i}`,
        productId: e.name,
        price: String(e.price),
        quantity: e.quantity ?? 1,
        type: e.type ?? "expense",
        products: makeProduct({ id: e.name, name: e.name }),
        tags: (e.tags ?? []).map((name) => makeTag({ id: name, name })),
      }),
    ),
  }) as any;
}

// A finished month: November 2025, looked at in December.
const DEC_2025 = new Date("2025-12-10T12:00:00");
const NOVEMBER = { year: 2025, month: 10 };

function build(transactions: any[], now = DEC_2025, extra = {}) {
  return monthlyReportService.buildMonthlyReport({
    transactions,
    ...NOVEMBER,
    now,
    ...extra,
  });
}

/** Three earlier months with the same groceries spend. */
function usualMonths() {
  return ["2025-08-05", "2025-09-05", "2025-10-05"].map((date) =>
    tx(date, [{ name: "Milk", price: 1000, tags: ["Groceries"] }]),
  );
}

describe("monthlyReportService", () => {
  describe("getMonthlyReport", () => {
    it("rejects a month that hasn't started", async () => {
      const [error, data] = await monthlyReportService.getMonthlyReport(
        "user-1",
        2026,
        0,
        DEC_2025,
      );

      expect(data).toBeNull();
      expect(error?.reason).toBe("MONTHLY_REPORT_FUTURE_MONTH");
      expect(mockTransactionService.getTransactionsBetween).not.toHaveBeenCalled();
    });

    it("returns a DB error when transactions fail to load", async () => {
      mockTransactionService.getTransactionsBetween.mockResolvedValue([
        { reason: "TRANSACTION_DB_ERROR", message: "boom" },
        null,
      ] as any);
      mockAnalyticsService.getPreferences.mockResolvedValue([
        null,
        { excludedTagIds: [], excludedProductIds: [] },
      ] as any);

      const [error] = await monthlyReportService.getMonthlyReport(
        "user-1",
        2025,
        10,
        DEC_2025,
      );

      expect(error?.reason).toBe("MONTHLY_REPORT_DB_ERROR");
    });

    it("returns a preferences error when preferences fail to load", async () => {
      mockTransactionService.getTransactionsBetween.mockResolvedValue([null, []] as any);
      mockAnalyticsService.getPreferences.mockResolvedValue([
        { reason: "ANALYTICS_PREFERENCES_DB_ERROR", message: "boom" },
        null,
      ] as any);

      const [error] = await monthlyReportService.getMonthlyReport(
        "user-1",
        2025,
        10,
        DEC_2025,
      );

      expect(error?.reason).toBe("MONTHLY_REPORT_PREFERENCES_ERROR");
    });

    it("loads the report month and the five before it, applying exclusions", async () => {
      mockTransactionService.getTransactionsBetween.mockResolvedValue([
        null,
        [
          tx("2025-11-03", [
            { name: "Milk", price: 300, tags: ["Groceries"] },
            { name: "Beer", price: 200, tags: ["Hidden"] },
          ]),
        ],
      ] as any);
      mockAnalyticsService.getPreferences.mockResolvedValue([
        null,
        { excludedTagIds: ["Hidden"], excludedProductIds: [] },
      ] as any);

      const [error, report] = await monthlyReportService.getMonthlyReport(
        "user-1",
        2025,
        10,
        DEC_2025,
      );

      expect(error).toBeNull();
      const [, start, end] =
        mockTransactionService.getTransactionsBetween.mock.calls[0];
      expect(start).toEqual(new Date(2025, 5, 1));
      expect(end.getMonth()).toBe(10);
      expect(end.getDate()).toBe(30);
      expect(report?.totals.expenses).toBe(500);
      expect(report?.topCategories.map((c) => c.id)).toEqual(["Groceries"]);
    });
  });

  describe("buildMonthlyReport", () => {
    it("totals the month and splits fixed from variable", () => {
      const report = build([
        tx("2025-11-01", [{ name: "Rent", price: 8000 }], { source: "recurring" }),
        tx("2025-11-02", [{ name: "Milk", price: 25, quantity: 4 }]),
        tx("2025-11-25", [{ name: "Salary", price: 20000, type: "income" }]),
        tx("2025-10-15", [{ name: "Milk", price: 50 }]),
      ]);

      expect(report.transactionCount).toBe(3);
      expect(report.totals).toEqual({
        expenses: 8100,
        income: 20000,
        net: 11900,
        savingsRate: 59.5,
        fixedExpenses: 8000,
        variableExpenses: 100,
      });
      expect(report.isCurrentMonth).toBe(false);
      expect(report.daysElapsed).toBe(30);
      expect(report.projectedExpenses).toBeNull();
    });

    it("scores the month against the baseline months", () => {
      const salary = (date: string) =>
        tx(date, [{ name: "Salary", price: 30000, type: "income" }]);
      const report = build([
        salary("2025-09-25"),
        tx("2025-09-05", [{ name: "Milk", price: 5000 }]),
        salary("2025-10-25"),
        tx("2025-10-05", [{ name: "Milk", price: 5000 }]),
        salary("2025-11-25"),
        tx("2025-11-05", [{ name: "Milk", price: 35000 }]),
      ]);

      expect(report.score.status).toBe("ready");
      if (report.score.status !== "ready") return;
      expect(report.score.delta).toBeLessThan(0);
      expect(report.score.comparisonScore).toBeGreaterThan(report.score.currentScore);
    });

    it("has no savings rate without income", () => {
      const report = build([tx("2025-11-02", [{ name: "Milk", price: 25 }])]);
      expect(report.totals.savingsRate).toBeNull();
    });

    it("averages only earlier months with data into the baseline", () => {
      const report = build([
        tx("2025-11-05", [{ name: "Milk", price: 900 }]),
        tx("2025-09-05", [{ name: "Milk", price: 1000 }]),
        tx("2025-10-05", [{ name: "Milk", price: 2000 }]),
        // Outside the three-month baseline, only part of the trend.
        tx("2025-06-05", [{ name: "Milk", price: 99999 }]),
      ]);

      expect(report.baselineMonthCount).toBe(2);
      expect(report.baseline?.expenses).toBe(1500);
      expect(report.trend.map((p) => p.expenses)).toEqual([99999, 0, 0, 1000, 2000, 900]);
      expect(report.trend[0]).toMatchObject({ year: 2025, month: 5 });
    });

    it("has no baseline, changes or new products for a first month", () => {
      const report = build([
        tx("2025-11-05", [{ name: "Laptop", price: 9000, tags: ["Tech"] }]),
      ]);

      expect(report.baseline).toBeNull();
      expect(report.categoryChanges).toEqual([]);
      expect(report.topCategories[0].baselineAmount).toBeNull();
      expect(report.highlights.some((h) => h.kind === "new-product")).toBe(false);
    });

    it("compares a running month with the same days of earlier months and projects the rest", () => {
      const now = new Date("2025-11-10T12:00:00");
      const report = build(
        [
          tx("2025-11-04", [{ name: "Milk", price: 400 }]),
          tx("2025-10-03", [{ name: "Milk", price: 300 }]),
          tx("2025-10-20", [{ name: "Milk", price: 900 }]),
        ],
        now,
      );

      expect(report.isCurrentMonth).toBe(true);
      expect(report.daysElapsed).toBe(10);
      expect(report.baseline?.expenses).toBe(300);
      expect(report.projectedExpenses).toBe(1300);
      expect(report.trend.at(-1)?.isPartial).toBe(true);
    });

    it("ranks top categories with their share and usual amount", () => {
      const report = build([
        ...usualMonths(),
        tx("2025-11-05", [
          { name: "Milk", price: 600, tags: ["Groceries"] },
          { name: "Cinema", price: 400, tags: ["Fun"] },
        ]),
      ]);

      expect(report.topCategories).toEqual([
        { id: "Groceries", name: "Groceries", amount: 600, share: 60, baselineAmount: 1000 },
        { id: "Fun", name: "Fun", amount: 400, share: 40, baselineAmount: 0 },
      ]);
    });

    it("counts spending without tags as untagged and merges product tags", () => {
      const report = build([
        tx("2025-11-05", [{ name: "Thing", price: 100 }]),
        makeTransaction({
          id: "tagged-product",
          date: new Date("2025-11-06T12:00:00"),
          entries: [
            makeEntry({
              price: "50",
              products: makeProduct({ id: "Bread", name: "Bread", tags: [makeTag({ id: "Bakery", name: "Bakery" })] }),
              tags: [],
            }),
          ],
        }) as any,
      ]);

      expect(report.topCategories.map((c) => c.id)).toEqual(["untagged", "Bakery"]);
    });

    it("lists only changes that clear both the amount and percentage thresholds", () => {
      const report = build([
        ...usualMonths(),
        tx("2025-11-05", [
          // +150: under the amount threshold
          { name: "Milk", price: 1150, tags: ["Groceries"] },
          // +300 from nothing
          { name: "Cinema", price: 300, tags: ["Fun"] },
        ]),
        tx("2025-10-06", [{ name: "Rent", price: 30000, tags: ["Housing"] }]),
        // +250 on 20000/month = 1.25%: under the percentage threshold
        tx("2025-08-06", [{ name: "Rent", price: 30000, tags: ["Housing"] }]),
        tx("2025-11-06", [{ name: "Rent", price: 20250, tags: ["Housing"] }]),
      ]);

      expect(report.categoryChanges.map((c) => [c.id, c.change])).toEqual([["Fun", 300]]);
    });

    it("sorts changes by the size of the move, drops included", () => {
      const report = build([
        ...usualMonths(),
        tx("2025-11-05", [{ name: "Cinema", price: 400, tags: ["Fun"] }]),
      ]);

      expect(report.categoryChanges.map((c) => [c.id, c.change])).toEqual([
        ["Groceries", -1000],
        ["Fun", 400],
      ]);
      expect(report.productChanges.map((c) => c.id)).toEqual(["Milk", "Cinema"]);
    });

    it("leaves excluded tags and products out of lists and changes", () => {
      const report = build(
        [
          ...usualMonths(),
          tx("2025-11-05", [{ name: "Cinema", price: 400, tags: ["Fun"] }]),
        ],
        DEC_2025,
        { excludedTagIds: ["Fun"], excludedProductIds: ["Milk"] },
      );

      expect(report.topCategories).toEqual([]);
      expect(report.categoryChanges.map((c) => c.id)).toEqual(["Groceries"]);
      expect(report.productChanges.map((c) => c.id)).toEqual(["Cinema"]);
      // Totals still count everything.
      expect(report.totals.expenses).toBe(400);
    });

    describe("highlights", () => {
      const kinds = (report: ReturnType<typeof build>) =>
        report.highlights.map((h) => h.kind);

      it("flags one-off purchases far above the usual purchase, not recurring ones", () => {
        const small = Array.from({ length: 9 }, (_, i) =>
          tx(`2025-10-${String(i + 1).padStart(2, "0")}`, [{ name: "Milk", price: 100 }]),
        );
        const report = build([
          ...small,
          tx("2025-11-08", [{ name: "Sofa", price: 6000 }], { store: "Furniture" }),
          tx("2025-11-01", [{ name: "Rent", price: 9000 }], { source: "recurring" }),
          tx("2025-11-09", [{ name: "Milk", price: 100 }]),
        ]);

        const large = report.highlights.filter((h) => h.kind === "large-purchase");
        expect(large).toEqual([
          expect.objectContaining({ store: "Furniture", date: "2025-11-08", amount: 6000 }),
        ]);
      });

      it("flags a day of many purchases that dwarfs the average day", () => {
        const report = build([
          ...Array.from({ length: 5 }, () => tx("2025-11-14", [{ name: "Gift", price: 300 }])),
          tx("2025-11-02", [{ name: "Milk", price: 50 }]),
        ]);

        expect(report.highlights).toContainEqual(
          expect.objectContaining({ kind: "spending-spike", day: 14, amount: 1500 }),
        );
      });

      it("flags products not bought in the earlier months", () => {
        const report = build([
          ...usualMonths(),
          tx("2025-11-05", [
            { name: "Milk", price: 1000 },
            { name: "Guitar", price: 1500 },
            { name: "Pick", price: 10 },
          ]),
        ]);

        const newProducts = report.highlights.filter((h) => h.kind === "new-product");
        expect(newProducts).toEqual([
          { kind: "new-product", productId: "Guitar", name: "Guitar", amount: 1500 },
        ]);
      });

      it("doesn't repeat a new product already shown as a big purchase", () => {
        const report = build([
          ...usualMonths(),
          tx("2025-11-05", [{ name: "Sofa", price: 9000 }]),
        ]);

        expect(kinds(report)).toContain("large-purchase");
        expect(kinds(report)).not.toContain("new-product");
      });

      it("reports the longest stretch without spending", () => {
        const report = build([
          tx("2025-11-01", [{ name: "Milk", price: 10 }]),
          tx("2025-11-03", [{ name: "Milk", price: 10 }]),
          tx("2025-11-10", [{ name: "Milk", price: 10 }]),
          tx("2025-11-30", [{ name: "Milk", price: 10 }]),
        ]);

        expect(report.highlights).toContainEqual({
          kind: "no-spend-streak",
          days: 19,
          startDay: 11,
          endDay: 29,
        });
      });

      it("only counts the days so far in a running month", () => {
        const report = build(
          [tx("2025-11-01", [{ name: "Milk", price: 10 }])],
          new Date("2025-11-04T12:00:00"),
        );

        expect(report.highlights).not.toContainEqual(
          expect.objectContaining({ kind: "no-spend-streak" }),
        );
      });

      it("nudges when a large part of spending is untagged, unless untagged is hidden", () => {
        const transactions = [
          tx("2025-11-05", [
            { name: "Thing", price: 400 },
            { name: "Milk", price: 600, tags: ["Groceries"] },
          ]),
        ];

        expect(build(transactions).highlights).toContainEqual({
          kind: "untagged-spending",
          amount: 400,
          share: 40,
        });
        expect(
          kinds(build(transactions, DEC_2025, { excludedTagIds: ["untagged"] })),
        ).not.toContain("untagged-spending");
      });

      it("is empty for a quiet, predictable month", () => {
        const report = build([
          ...usualMonths(),
          ...Array.from({ length: 30 }, (_, i) =>
            tx(`2025-11-${String(i + 1).padStart(2, "0")}`, [
              { name: "Milk", price: 33, tags: ["Groceries"] },
            ]),
          ),
        ]);

        expect(report.highlights).toEqual([]);
      });
    });
  });
});
