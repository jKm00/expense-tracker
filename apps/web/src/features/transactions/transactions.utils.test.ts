import { describe, expect, it } from "vitest";
import { makeTransaction } from "../__test-fixtures__";
import { transactionUtils } from "./transactions.utils";

describe("toRestoreTransactionDTO", () => {
  it("keeps null fields and the review flag, and drops entry ids", () => {
    const date = "2026-12-01T10:00:00";
    const now = new Date("2026-12-01T10:00:00Z");
    const dto = transactionUtils.toRestoreTransactionDTO({
      id: "t1",
      userId: "u1",
      store: null,
      description: null,
      source: "integration",
      recurringId: null,
      receiptScanId: null,
      needsReview: true,
      totalPrice: "-89.90",
      date,
      createdAt: now,
      updatedAt: now,
      entries: [
        {
          id: "e1",
          transactionId: "t1",
          productId: "p1",
          price: "89.90",
          quantity: 2,
          type: "expense",
          products: { name: "Integration import item" },
          tags: [{ id: "tag1" }],
        },
      ],
    });

    expect(dto).toEqual({
      transactionId: "t1",
      store: null,
      description: null,
      source: "integration",
      date,
      needsReview: true,
      entries: [
        {
          product: { id: "p1", name: "Integration import item" },
          quantity: "2",
          price: "89.90",
          type: "expense",
          tagIds: ["tag1"],
        },
      ],
    });
  });
});

describe("group", () => {
  it("keeps purchases on the day they were saved with, newest first", () => {
    const transactions = [
      "2026-11-10T23:59:00",
      "2026-11-11T00:00:00",
      "2026-11-11T18:30:00",
    ].map((date) => makeTransaction({ date }));

    const groups = transactionUtils.group(transactions as any);

    expect(groups.map((group) => group.map((t) => t.date))).toEqual([
      ["2026-11-11T18:30:00", "2026-11-11T00:00:00"],
      ["2026-11-10T23:59:00"],
    ]);
  });
});
