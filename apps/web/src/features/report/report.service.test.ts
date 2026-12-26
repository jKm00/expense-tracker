import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  makeEntry,
  makeProduct,
  makeRecurring,
  makeTag,
  makeTransaction,
} from "../__test-fixtures__";

vi.mock("../transactions/transactions.service", () => ({
  transactionService: {
    getTransactionsBetween: vi.fn(),
  },
}));

vi.mock("../recurring/recurring.service", () => ({
  recurringService: {
    getRecurrings: vi.fn(),
  },
}));

vi.mock("./report.repo", () => ({
  reportRepo: {
    getDismissals: vi.fn(),
    saveDismissal: vi.fn(),
    removeDismissal: vi.fn(),
  },
}));

import { reportService } from "./report.service";
import type { GetReportItemDTO } from "./report.dtos";
import { getReportItemKey } from "./report.utils";
import { reportRepo } from "./report.repo";
import { transactionService } from "../transactions/transactions.service";
import { recurringService } from "../recurring/recurring.service";

const mockTransactionService = vi.mocked(transactionService);
const mockRecurringService = vi.mocked(recurringService);
const mockReportRepo = vi.mocked(reportRepo);

beforeEach(() => {
  vi.resetAllMocks();
  mockReportRepo.getDismissals.mockResolvedValue([]);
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
  options: { store?: string | null; source?: string; description?: string } = {},
) {
  txCounter += 1;
  const id = `tx-${txCounter}`;
  return makeTransaction({
    id,
    date: `${date}T12:00:00`,
    store: options.store === undefined ? "Store" : options.store,
    description: options.description ?? null,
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

function buildMonth(transactions: any[], now = DEC_2025, extra = {}) {
  return reportService.buildReport({
    transactions,
    period: "month",
    year: 2025,
    month: 10,
    now,
    ...extra,
  });
}

function buildYear(transactions: any[], now = new Date("2026-02-10T12:00:00"), extra = {}) {
  return reportService.buildReport({
    transactions,
    period: "year",
    year: 2025,
    month: 0,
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

describe("reportService", () => {
  describe("getReport", () => {
    it("rejects a period that hasn't started", async () => {
      const [error, data] = await reportService.getReport(
        "user-1",
        { period: "month", year: 2026, month: 0 },
        DEC_2025,
      );

      expect(data).toBeNull();
      expect(error?.reason).toBe("REPORT_FUTURE_PERIOD");
      expect(mockTransactionService.getTransactionsBetween).not.toHaveBeenCalled();
    });

    it("allows the running year", async () => {
      mockTransactionService.getTransactionsBetween.mockResolvedValue([null, []] as any);
      mockRecurringService.getRecurrings.mockResolvedValue([null, []] as any);

      const [error] = await reportService.getReport(
        "user-1",
        { period: "year", year: 2025, month: 0 },
        DEC_2025,
      );

      expect(error).toBeNull();
    });

    it("returns a DB error when transactions fail to load", async () => {
      mockTransactionService.getTransactionsBetween.mockResolvedValue([
        { reason: "TRANSACTION_DB_ERROR", message: "boom" },
        null,
      ] as any);
      mockRecurringService.getRecurrings.mockResolvedValue([null, []] as any);

      const [error] = await reportService.getReport(
        "user-1",
        { period: "month", year: 2025, month: 10 },
        DEC_2025,
      );

      expect(error?.reason).toBe("REPORT_DB_ERROR");
    });

    it("returns a recurring error when recurring items fail to load", async () => {
      mockTransactionService.getTransactionsBetween.mockResolvedValue([null, []] as any);
      mockRecurringService.getRecurrings.mockResolvedValue([
        { reason: "RECURRING_DB_ERROR", message: "boom" },
        null,
      ] as any);

      const [error] = await reportService.getReport(
        "user-1",
        { period: "month", year: 2025, month: 10 },
        DEC_2025,
      );

      expect(error?.reason).toBe("REPORT_RECURRING_ERROR");
    });

    it("loads the report month and the eleven before it", async () => {
      mockTransactionService.getTransactionsBetween.mockResolvedValue([
        null,
        [tx("2025-11-03", [{ name: "Milk", price: 300 }])],
      ] as any);
      mockRecurringService.getRecurrings.mockResolvedValue([null, []] as any);

      const [error, report] = await reportService.getReport(
        "user-1",
        { period: "month", year: 2025, month: 10 },
        DEC_2025,
      );

      expect(error).toBeNull();
      const [, start, end] = mockTransactionService.getTransactionsBetween.mock.calls[0];
      expect(start).toBe("2024-12-01T00:00:00");
      expect(end).toBe("2025-12-01T00:00:00");
      expect(report?.totals.expenses).toBe(300);
    });

    it("loads the report year and the year before it", async () => {
      mockTransactionService.getTransactionsBetween.mockResolvedValue([null, []] as any);
      mockRecurringService.getRecurrings.mockResolvedValue([null, []] as any);

      await reportService.getReport(
        "user-1",
        { period: "year", year: 2025, month: 4 },
        new Date("2026-02-10T12:00:00"),
      );

      const [, start, end] = mockTransactionService.getTransactionsBetween.mock.calls[0];
      expect(start).toBe("2024-01-01T00:00:00");
      expect(end).toBe("2026-01-01T00:00:00");
    });
  });

  describe("buildReport (month)", () => {
    it("totals the month and its fixed costs", () => {
      const report = buildMonth([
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
      });
      expect(report.isCurrent).toBe(false);
      expect(report.daysElapsed).toBe(30);
      expect(report.daysInPeriod).toBe(30);
      expect(report.projectedExpenses).toBeNull();
    });

    it("scores the month against the baseline months", () => {
      const salary = (date: string) =>
        tx(date, [{ name: "Salary", price: 30000, type: "income" }]);
      const report = buildMonth([
        salary("2025-09-25"),
        tx("2025-09-05", [{ name: "Milk", price: 5000 }]),
        salary("2025-10-25"),
        tx("2025-10-05", [{ name: "Milk", price: 5000 }]),
        salary("2025-11-25"),
        tx("2025-11-05", [{ name: "Milk", price: 35000 }]),
      ]);

      expect(report.score?.status).toBe("ready");
      if (report.score?.status !== "ready") return;
      expect(report.score.delta).toBeLessThan(0);
    });

    it("has no savings rate without income", () => {
      const report = buildMonth([tx("2025-11-02", [{ name: "Milk", price: 25 }])]);
      expect(report.totals.savingsRate).toBeNull();
    });

    it("averages only earlier months with data into the baseline", () => {
      const report = buildMonth([
        tx("2025-11-05", [{ name: "Milk", price: 900 }]),
        tx("2025-09-05", [{ name: "Milk", price: 1000 }]),
        tx("2025-10-05", [{ name: "Milk", price: 2000 }]),
        // Outside the three-month baseline, only part of the trend.
        tx("2025-06-05", [{ name: "Milk", price: 99999 }]),
      ]);

      expect(report.baselineMonthCount).toBe(2);
      expect(report.baseline?.expenses).toBe(1500);
    });

    it("has no baseline, changes or new products for a first month", () => {
      const report = buildMonth([
        tx("2025-11-05", [{ name: "Laptop", price: 9000, tags: ["Tech"] }]),
      ]);

      expect(report.baseline).toBeNull();
      expect(report.categoryChanges).toEqual([]);
      expect(report.tags[0].baselineAmount).toBeNull();
      expect(report.activity.every((point) => point.usual === null)).toBe(true);
      expect(report.insights.some((i) => i.kind === "new-product")).toBe(false);
    });

    it("compares a running month with the same days of earlier months and projects the rest", () => {
      const report = buildMonth(
        [
          tx("2025-11-04", [{ name: "Milk", price: 400 }]),
          tx("2025-10-03", [{ name: "Milk", price: 300 }]),
          tx("2025-10-20", [{ name: "Milk", price: 900 }]),
        ],
        new Date("2025-11-10T12:00:00"),
      );

      expect(report.isCurrent).toBe(true);
      expect(report.daysElapsed).toBe(10);
      expect(report.baseline?.expenses).toBe(300);
      expect(report.projectedExpenses).toBe(1300);
    });

    it("charts every day of the month with the usual day of earlier months", () => {
      const report = buildMonth([
        tx("2025-11-03", [{ name: "Milk", price: 100 }]),
        tx("2025-11-03", [{ name: "Salary", price: 500, type: "income" }]),
        // 31 days in October
        tx("2025-10-10", [{ name: "Milk", price: 310 }]),
      ]);

      expect(report.activity).toHaveLength(30);
      expect(report.activity[2]).toEqual({ key: 3, expenses: 100, income: 500, usual: 10 });
    });

    it("lists every tag, product and store with share, usual amount and a daily series", () => {
      const report = buildMonth([
        ...usualMonths(),
        tx("2025-11-05", [
          { name: "Milk", price: 600, tags: ["Groceries"] },
          { name: "Cinema", price: 400, tags: ["Fun"] },
        ]),
      ]);

      expect(report.tags).toEqual([
        {
          key: "Groceries",
          id: "Groceries",
          name: "Groceries",
          amount: 600,
          count: 1,
          share: 60,
          baselineAmount: 1000,
          series: Array.from({ length: 30 }, (_, i) => (i === 4 ? 600 : 0)),
          related: [{ name: "Milk", amount: 600 }],
        },
        expect.objectContaining({ key: "Fun", share: 40, baselineAmount: 0 }),
      ]);
      expect(report.stores).toEqual([
        expect.objectContaining({
          key: "name:Store",
          id: null,
          amount: 1000,
          count: 1,
          related: [
            { name: "Milk", amount: 600 },
            { name: "Cinema", amount: 400 },
          ],
        }),
      ]);
      expect(report.products.find((p) => p.key === "Cinema")?.related).toEqual([
        { name: "Fun", amount: 400 },
      ]);
    });

    it("keeps items that dropped to nothing, leaves out ones outside the baseline", () => {
      const report = buildMonth([
        ...usualMonths(),
        tx("2025-03-05", [{ name: "Ski", price: 5000, tags: ["Sport"] }]),
        tx("2025-11-05", [{ name: "Cinema", price: 400, tags: ["Fun"] }]),
      ]);

      expect(report.tags.map((t) => [t.key, t.amount])).toEqual([
        ["Fun", 400],
        ["Groceries", 0],
      ]);
    });

    it("counts spending without tags as untagged and merges product tags", () => {
      const report = buildMonth([
        tx("2025-11-05", [{ name: "Thing", price: 100 }]),
        makeTransaction({
          id: "tagged-product",
          date: "2025-11-06T12:00:00",
          entries: [
            makeEntry({
              price: "50",
              products: makeProduct({
                id: "Bread",
                name: "Bread",
                tags: [makeTag({ id: "Bakery", name: "Bakery" })],
              }),
              tags: [],
            }),
          ],
        }) as any,
      ]);

      expect(report.tags.map((t) => [t.key, t.id])).toEqual([
        ["untagged", null],
        ["Bakery", "Bakery"],
      ]);
    });

    it("lists only changes that clear both the amount and percentage thresholds", () => {
      const report = buildMonth([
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

      expect(report.categoryChanges.map((c) => [c.key, c.change])).toEqual([["Fun", 300]]);
    });

    it("sorts changes by the size of the move, drops included", () => {
      const report = buildMonth([
        ...usualMonths(),
        tx("2025-11-05", [{ name: "Cinema", price: 400, tags: ["Fun"] }]),
      ]);

      expect(report.categoryChanges.map((c) => [c.key, c.change])).toEqual([
        ["Groceries", -1000],
        ["Fun", 400],
      ]);
      expect(report.productChanges.map((c) => c.key)).toEqual(["Milk", "Cinema"]);
    });

    it("records the period's standouts", () => {
      const report = buildMonth([
        tx("2025-11-01", [{ name: "Milk", price: 10, quantity: 3 }], { store: "Shop" }),
        tx("2025-11-03", [{ name: "Milk", price: 10 }], { store: "Shop" }),
        tx("2025-11-10", [{ name: "Sofa", price: 900 }], { store: "Furniture" }),
        tx("2025-11-30", [{ name: "Milk", price: 10 }], { store: "Shop" }),
      ]);

      expect(report.records).toEqual({
        biggestPurchase: expect.objectContaining({ store: "Furniture", amount: 900 }),
        biggestDay: { date: "2025-11-10", amount: 900 },
        mostBought: { name: "Milk", count: 5, amount: 50 },
        goToStore: { name: "Shop", count: 3, amount: 50 },
        busiestWeekday: { weekday: 1, count: 2 }, // the 3rd and 10th are Mondays
        longestNoSpendStreak: 19,
      });
    });

    describe("insights", () => {
      const kinds = (report: ReturnType<typeof buildMonth>) =>
        report.insights.map((i) => i.kind);

      it("flags one-off purchases far above the usual purchase, not recurring ones", () => {
        const small = Array.from({ length: 9 }, (_, i) =>
          tx(`2025-10-${String(i + 1).padStart(2, "0")}`, [{ name: "Milk", price: 100 }]),
        );
        const report = buildMonth([
          ...small,
          tx("2025-11-08", [{ name: "Sofa", price: 6000 }], { store: "Furniture" }),
          tx("2025-11-01", [{ name: "Rent", price: 9000 }], { source: "recurring" }),
          tx("2025-11-09", [{ name: "Milk", price: 100 }]),
        ]);

        expect(report.insights.filter((i) => i.kind === "large-purchase")).toEqual([
          expect.objectContaining({ store: "Furniture", date: "2025-11-08", amount: 6000 }),
        ]);
      });

      it("flags a day of many purchases that dwarfs the average day", () => {
        const report = buildMonth([
          ...Array.from({ length: 5 }, () => tx("2025-11-14", [{ name: "Gift", price: 300 }])),
          tx("2025-11-02", [{ name: "Milk", price: 50 }]),
        ]);

        expect(report.insights).toContainEqual(
          expect.objectContaining({ kind: "spending-spike", date: "2025-11-14", amount: 1500 }),
        );
      });

      it("flags products not bought in the earlier months", () => {
        const report = buildMonth([
          ...usualMonths(),
          tx("2025-11-05", [
            { name: "Milk", price: 1000 },
            { name: "Guitar", price: 1500 },
            { name: "Pick", price: 10 },
          ]),
        ]);

        expect(report.insights.filter((i) => i.kind === "new-product")).toEqual([
          {
            kind: "new-product",
            dismissal: { kind: "new-product", subject: "Guitar", name: "Guitar" },
            key: "Guitar",
            name: "Guitar",
            amount: 1500,
          },
        ]);
      });

      it("keeps a dismissed place's later payments out, without calling them a busy day or new", () => {
        const loan = (date: string) =>
          tx(date, [{ name: "Loan", price: 12000, tags: ["House"] }], { store: "House Loan" });
        const october = buildMonth(
          [
            tx("2025-10-02", [{ name: "Milk", price: 100 }]),
            tx("2025-10-03", [{ name: "Milk", price: 100 }]),
            loan("2025-10-15"),
          ],
          DEC_2025,
          { month: 9 },
        );
        const { dismissal } = october.insights.find((i) => i.kind === "large-purchase")!;

        const november = buildMonth(
          [
            ...usualMonths(),
            loan("2025-11-15"),
            tx("2025-11-20", [{ name: "Sofa", price: 9000, tags: ["House"] }], {
              store: "Furniture",
            }),
          ],
          DEC_2025,
          { dismissals: [dismissal] },
        );

        expect(november.insights).toEqual([
          expect.objectContaining({ kind: "large-purchase", store: "Furniture" }),
        ]);
        expect(november.totals.expenses).toBe(21000);
        expect(november.dismissals).toEqual([dismissal]);
      });

      it("leaves out every kind of insight once dismissed", () => {
        const transactions = [
          ...usualMonths(),
          ...Array.from({ length: 5 }, () => tx("2025-11-14", [{ name: "Gift", price: 300 }])),
        ];
        const extra = {
          recurrings: [makeRecurring({ id: "rec-1", start: new Date("2025-11-03T12:00:00") })],
        };
        const report = buildMonth(transactions, DEC_2025, extra);
        expect(kinds(report).sort()).toEqual([
          "new-product",
          "new-recurring",
          "spending-spike",
          "untagged-spending",
        ]);

        const dismissals = report.insights.map((i) => i.dismissal);
        expect(buildMonth(transactions, DEC_2025, { ...extra, dismissals }).insights).toEqual([]);
      });

      it("doesn't repeat a new product already shown as a big purchase", () => {
        const report = buildMonth([
          ...usualMonths(),
          tx("2025-11-05", [{ name: "Sofa", price: 9000 }]),
        ]);

        expect(kinds(report)).toContain("large-purchase");
        expect(kinds(report)).not.toContain("new-product");
      });

      it("flags recurring expenses that started in the period", () => {
        const report = buildMonth([tx("2025-11-05", [{ name: "Milk", price: 10 }])], DEC_2025, {
          recurrings: [
            makeRecurring({
              id: "gym",
              price: "-450",
              start: new Date("2025-11-15"),
              products: makeProduct({ name: "Gym" }),
            }),
            makeRecurring({ id: "old", start: new Date("2025-01-01") }),
            makeRecurring({ id: "off", start: new Date("2025-11-02"), isActive: false }),
            makeRecurring({ id: "paid", start: new Date("2025-11-02"), type: "income" }),
          ],
        });

        expect(report.insights.filter((i) => i.kind === "new-recurring")).toEqual([
          {
            kind: "new-recurring",
            dismissal: { kind: "new-recurring", subject: "gym", name: "Gym" },
            recurringId: "gym",
            name: "Gym",
            monthlyAmount: 450,
            yearlyAmount: 5400,
          },
        ]);
      });

      it("nudges when a large part of spending is untagged", () => {
        const report = buildMonth([
          tx("2025-11-05", [
            { name: "Thing", price: 400 },
            { name: "Milk", price: 600, tags: ["Groceries"] },
          ]),
        ]);

        expect(report.insights).toContainEqual(
          expect.objectContaining({
            kind: "untagged-spending",
            amount: 400,
            share: 40,
          }),
        );
      });

      it("is empty for a quiet, predictable month", () => {
        const report = buildMonth([
          ...usualMonths(),
          ...Array.from({ length: 30 }, (_, i) =>
            tx(`2025-11-${String(i + 1).padStart(2, "0")}`, [
              { name: "Milk", price: 33, tags: ["Groceries"] },
            ]),
          ),
        ]);

        expect(report.insights).toEqual([]);
      });
    });
  });

  describe("buildReport (year)", () => {
    it("totals the year against the previous year, without a score", () => {
      const report = buildYear([
        tx("2025-03-05", [{ name: "Milk", price: 600 }]),
        tx("2025-07-05", [{ name: "Milk", price: 400 }]),
        tx("2024-05-05", [{ name: "Milk", price: 2000 }]),
      ]);

      expect(report.month).toBeNull();
      expect(report.totals.expenses).toBe(1000);
      expect(report.baseline?.expenses).toBe(2000);
      expect(report.baselineMonthCount).toBe(0);
      expect(report.score).toBeNull();
      expect(report.daysInPeriod).toBe(365);
    });

    it("compares a running year with the same days of last year and projects the rest", () => {
      const report = buildYear(
        [
          tx("2025-02-01", [{ name: "Milk", price: 500 }]),
          tx("2024-02-10", [{ name: "Milk", price: 300 }]),
          tx("2024-02-20", [{ name: "Milk", price: 900 }]),
        ],
        new Date("2025-02-15T12:00:00"),
      );

      expect(report.isCurrent).toBe(true);
      expect(report.daysElapsed).toBe(46);
      expect(report.baseline?.expenses).toBe(300);
      expect(report.projectedExpenses).toBe(1400);
    });

    it("charts every month with the same month of last year", () => {
      const report = buildYear([
        tx("2025-03-05", [{ name: "Milk", price: 600 }]),
        tx("2024-03-09", [{ name: "Milk", price: 450 }]),
      ]);

      expect(report.activity).toHaveLength(12);
      expect(report.activity[2]).toEqual({ key: 2, expenses: 600, income: 0, usual: 450 });
      expect(report.activity[0].usual).toBe(0);
    });

    it("splits items by month of the report year", () => {
      const report = buildYear([
        tx("2025-03-05", [{ name: "Milk", price: 600 }]),
        tx("2024-03-09", [{ name: "Milk", price: 450 }]),
      ]);

      expect(report.products[0].series).toHaveLength(12);
      expect(report.products[0].series[2]).toBe(600);
      expect(report.products[0].baselineAmount).toBe(450);
    });

    it("compares changes with last year", () => {
      const report = buildYear([
        tx("2025-03-05", [{ name: "Cinema", price: 900, tags: ["Fun"] }]),
        tx("2024-03-09", [{ name: "Cinema", price: 200, tags: ["Fun"] }]),
      ]);

      expect(report.categoryChanges).toEqual([
        { key: "Fun", name: "Fun", amount: 900, baselineAmount: 200, change: 700 },
      ]);
    });
  });

  describe("dismissals", () => {
    const dismissal = { kind: "large-purchase" as const, subject: "house loan", name: "House Loan" };

    it("saves and removes them", async () => {
      expect(await reportService.dismissInsight("user-1", dismissal)).toEqual([null, { success: true }]);
      expect(mockReportRepo.saveDismissal).toHaveBeenCalledWith("user-1", dismissal);

      expect(await reportService.restoreInsight("user-1", dismissal)).toEqual([null, { success: true }]);
      expect(mockReportRepo.removeDismissal).toHaveBeenCalledWith("user-1", dismissal);
    });

    it("returns an error when the database fails", async () => {
      mockReportRepo.getDismissals.mockRejectedValue(new Error("DB error"));
      mockReportRepo.saveDismissal.mockRejectedValue(new Error("DB error"));
      mockReportRepo.removeDismissal.mockRejectedValue(new Error("DB error"));
      mockTransactionService.getTransactionsBetween.mockResolvedValue([null, []] as any);
      mockRecurringService.getRecurrings.mockResolvedValue([null, []] as any);

      const [reportError] = await reportService.getReport(
        "user-1",
        { period: "month", year: 2025, month: 10 },
        DEC_2025,
      );
      const [dismissError] = await reportService.dismissInsight("user-1", dismissal);
      const [restoreError] = await reportService.restoreInsight("user-1", dismissal);

      expect(reportError?.reason).toBe("REPORT_DISMISSALS_ERROR");
      expect(dismissError?.reason).toBe("REPORT_DISMISS_ERROR");
      expect(restoreError?.reason).toBe("REPORT_RESTORE_ERROR");
    });
  });

  describe("getReportItem", () => {
    const november = {
      period: "month" as const,
      year: 2025,
      month: 10,
      kind: "tags" as const,
      itemKey: "Groceries",
    };
    const load = async (input: Partial<GetReportItemDTO>) => {
      mockTransactionService.getTransactionsBetween.mockResolvedValue([
        null,
        [
          tx("2025-10-05", [{ name: "Flour", price: 40, tags: ["Groceries", "Essentials"] }]),
          tx("2025-11-05", [
            { name: "Flour", price: 50, tags: ["Groceries", "Essentials"] },
            { name: "Chicken", price: 100, tags: ["Groceries", "Protein"] },
            { name: "Shake", price: 30, tags: ["Protein"] },
            { name: "Fuel", price: 500 },
          ]),
        ],
      ] as any);
      const [error, item] = await reportService.getReportItem(
        "user-1",
        { ...november, ...input },
        DEC_2025,
      );
      expect(error).toBeNull();
      return item;
    };

    it("leaves out entries with an excluded tag", async () => {
      const item = await load({ withoutTags: ["Essentials"] });

      expect(item?.amount).toBe(100);
      expect(item?.series[4]).toBe(100);
      expect(item?.related.map((product) => product.name)).toEqual(["Chicken"]);
      // October had purchases, only none that match: usually nothing, not unknown.
      expect(item?.baselineAmount).toBe(0);
    });

    it("needs every included tag", async () => {
      const item = await load({ withTags: ["Protein"] });

      expect(item?.amount).toBe(100);
    });

    it("narrows down a store", async () => {
      const store = { kind: "stores" as const, itemKey: getReportItemKey({ id: null, name: "Store" }) };

      expect((await load(store))?.amount).toBe(680);
      expect((await load({ ...store, withoutTags: ["untagged"] }))?.amount).toBe(180);
    });

    it("is null when the filter leaves nothing", async () => {
      expect(await load({ withoutTags: ["Essentials", "Protein"] })).toBeNull();
    });

    it("loads only the period and its baseline", async () => {
      await load({});

      const [, start, end] = mockTransactionService.getTransactionsBetween.mock.calls[0];
      expect(start).toBe("2025-08-01T00:00:00");
      expect(end).toBe("2025-12-01T00:00:00");
    });

    it("rejects a future period and reports a DB error", async () => {
      const [futureError] = await reportService.getReportItem(
        "user-1",
        { ...november, year: 2026 },
        DEC_2025,
      );
      expect(futureError?.reason).toBe("REPORT_ITEM_FUTURE_PERIOD");

      mockTransactionService.getTransactionsBetween.mockResolvedValue([
        { reason: "TRANSACTION_DB_ERROR", message: "boom" },
        null,
      ] as any);
      const [dbError] = await reportService.getReportItem("user-1", november, DEC_2025);
      expect(dbError?.reason).toBe("REPORT_ITEM_DB_ERROR");
    });
  });

  describe("getReportPurchases", () => {
    it("rejects a day that hasn't come yet", async () => {
      const [error] = await reportService.getReportPurchases(
        "user-1",
        { year: 2025, month: 11, day: 20 },
        DEC_2025,
      );

      expect(error?.reason).toBe("REPORT_PURCHASES_FUTURE_PERIOD");
      expect(mockTransactionService.getTransactionsBetween).not.toHaveBeenCalled();
    });

    it("loads one day", async () => {
      mockTransactionService.getTransactionsBetween.mockResolvedValue([null, []] as any);

      await reportService.getReportPurchases(
        "user-1",
        { year: 2025, month: 10, day: 4 },
        DEC_2025,
      );

      const [, start, end] = mockTransactionService.getTransactionsBetween.mock.calls[0];
      expect(start).toBe("2025-11-04T00:00:00");
      expect(end).toBe("2025-11-05T00:00:00");
    });

    it("loads a whole month without a day", async () => {
      mockTransactionService.getTransactionsBetween.mockResolvedValue([null, []] as any);

      await reportService.getReportPurchases("user-1", { year: 2025, month: 10 }, DEC_2025);

      const [, start, end] = mockTransactionService.getTransactionsBetween.mock.calls[0];
      expect(start).toBe("2025-11-01T00:00:00");
      expect(end).toBe("2025-12-01T00:00:00");
    });

    it("returns a DB error when transactions fail to load", async () => {
      mockTransactionService.getTransactionsBetween.mockResolvedValue([
        { reason: "TRANSACTION_DB_ERROR", message: "boom" },
        null,
      ] as any);

      const [error] = await reportService.getReportPurchases(
        "user-1",
        { year: 2025, month: 10 },
        DEC_2025,
      );

      expect(error?.reason).toBe("REPORT_PURCHASES_DB_ERROR");
    });
  });

  describe("buildReportPurchases", () => {
    const transactions = () => [
      tx(
        "2025-11-05",
        [
          { name: "Milk", price: 20, quantity: 2, tags: ["Groceries"] },
          { name: "Beer", price: 50, tags: ["Fun"] },
          { name: "Refund", price: 30, type: "income" },
        ],
        { store: " Shop " },
      ),
      tx("2025-11-02", [{ name: "Milk", price: 20, tags: ["Groceries"] }], { store: "Kiosk" }),
      tx("2025-11-05", [{ name: "Salary", price: 9000, type: "income" }]),
      tx("2025-10-31", [{ name: "Milk", price: 20 }]),
    ];

    it("lists every expense on a day", () => {
      const purchases = reportService.buildReportPurchases(transactions(), {
        year: 2025,
        month: 10,
        day: 5,
      });

      expect(purchases).toEqual([
        expect.objectContaining({
          date: "2025-11-05",
          store: "Shop",
          amount: 90,
          items: [
            { name: "Milk", quantity: 2, unitPrice: 20, amount: 40 },
            { name: "Beer", quantity: 1, unitPrice: 50, amount: 50 },
          ],
        }),
      ]);
    });

    it("keeps only a product's entries, oldest first", () => {
      const purchases = reportService.buildReportPurchases(transactions(), {
        year: 2025,
        month: 10,
        kind: "products",
        itemKey: "Milk",
      });

      expect(purchases.map((p) => [p.date, p.amount])).toEqual([
        ["2025-11-02", 20],
        ["2025-11-05", 40],
      ]);
    });

    it("keeps only what passes the explorer's tag filter", () => {
      const purchases = reportService.buildReportPurchases(transactions(), {
        year: 2025,
        month: 10,
        kind: "stores",
        itemKey: "name:Shop",
        withoutTags: ["Fun"],
      });

      expect(purchases.map((p) => p.amount)).toEqual([40]);
    });

    it("keeps a tag's entries", () => {
      const purchases = reportService.buildReportPurchases(transactions(), {
        year: 2025,
        month: 10,
        kind: "tags",
        itemKey: "Fun",
      });

      expect(purchases.map((p) => p.amount)).toEqual([50]);
    });

    it("keeps every expense of a store's visits", () => {
      const purchases = reportService.buildReportPurchases(transactions(), {
        year: 2025,
        month: 10,
        kind: "stores",
        itemKey: "name:Shop",
      });

      expect(purchases.map((p) => p.amount)).toEqual([90]);
    });
  });
});
