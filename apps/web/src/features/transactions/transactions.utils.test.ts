import { describe, expect, it } from "vitest";
import { transactionUtils } from "./transactions.utils";

describe("toRestoreTransactionDTO", () => {
  it("keeps null fields and the review flag, and drops entry ids", () => {
    const date = new Date("2026-12-01T10:00:00Z");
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
      createdAt: date,
      updatedAt: date,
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
