import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("./shortcuts.repo", () => ({
  shortcutRepo: {
    getAll: vi.fn(),
    getOne: vi.fn(),
    save: vi.fn(),
    update: vi.fn(),
    softDelete: vi.fn(),
    setShowOnHome: vi.fn(),
    reorder: vi.fn(),
  },
}));

vi.mock("../products/products.service", () => ({
  productService: {
    assertProductsOwned: vi.fn(),
  },
}));

vi.mock("../transactions/transactions.service", () => ({
  transactionService: {
    getTransaction: vi.fn(),
    updateTransaction: vi.fn(),
  },
}));

vi.mock("../stores/stores.service", () => ({
  storeService: {
    resolveStoreName: vi.fn(),
  },
}));

import { shortcutService } from "./shortcuts.service";
import { storeService } from "../stores/stores.service";
import { transactionService } from "../transactions/transactions.service";
import { shortcutRepo } from "./shortcuts.repo";
import { productService } from "../products/products.service";
import { ShortcutWithProducts } from "./shortcuts.models";

const repo = vi.mocked(shortcutRepo);
const products = vi.mocked(productService);
const transactions = vi.mocked(transactionService);

function makeTransaction(overrides: Record<string, unknown> = {}) {
  return {
    id: "t1",
    userId: "u1",
    store: "Rema 1000",
    description: null,
    source: "integration",
    needsReview: true,
    totalPrice: "-89.90",
    date: new Date("2026-12-01T10:00:00Z"),
    createdAt: new Date(),
    updatedAt: new Date(),
    entries: [],
    ...overrides,
  } as any;
}

function makeShortcut(
  overrides: Partial<ShortcutWithProducts> = {},
): ShortcutWithProducts {
  return {
    id: "s1",
    userId: "u1",
    name: "Energy drink",
    store: null,
    type: "expense",
    price: "25.00",
    showOnHome: false,
    position: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
    products: [{ id: "p1", name: "Energy drink" }],
    ...overrides,
  };
}

const input = {
  name: "Canteen",
  type: "expense" as const,
  price: null,
  productIds: ["p1", "p2", "p1"],
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(storeService.resolveStoreName).mockImplementation(
    async (_userId, store) => store,
  );
});

describe("shortcutService", () => {
  describe("getShortcuts", () => {
    it("returns the user's shortcuts", async () => {
      repo.getAll.mockResolvedValue([makeShortcut()]);
      const [error, items] = await shortcutService.getShortcuts("u1");
      expect(error).toBeNull();
      expect(items).toHaveLength(1);
    });

    it("returns SHORTCUT_DB_ERROR when the repo throws", async () => {
      repo.getAll.mockRejectedValue(new Error("boom"));
      const [error] = await shortcutService.getShortcuts("u1");
      expect(error?.reason).toBe("SHORTCUT_DB_ERROR");
    });
  });

  describe("getShortcut", () => {
    it("returns SHORTCUT_NOT_FOUND when missing or deleted", async () => {
      repo.getOne.mockResolvedValue(null);
      expect((await shortcutService.getShortcut("u1", "s1"))[0]?.reason).toBe(
        "SHORTCUT_NOT_FOUND",
      );

      repo.getOne.mockResolvedValue(makeShortcut({ deletedAt: new Date() }));
      expect((await shortcutService.getShortcut("u1", "s1"))[0]?.reason).toBe(
        "SHORTCUT_NOT_FOUND",
      );
    });

    it("looks the shortcut up scoped to the user", async () => {
      repo.getOne.mockResolvedValue(makeShortcut());
      await shortcutService.getShortcut("u1", "s1");
      expect(repo.getOne).toHaveBeenCalledWith("u1", "s1");
    });
  });

  describe("createShortcut", () => {
    it("saves with de-duplicated product ids and a null price to ask", async () => {
      products.assertProductsOwned.mockResolvedValue([null, null] as never);
      repo.save.mockResolvedValue(makeShortcut() as never);

      const [error] = await shortcutService.createShortcut("u1", input);

      expect(error).toBeNull();
      expect(products.assertProductsOwned).toHaveBeenCalledWith("u1", [
        "p1",
        "p2",
      ]);
      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({ userId: "u1", price: null, store: null }),
        ["p1", "p2"],
      );
    });

    it("saves the merged store name when the store is an alias", async () => {
      products.assertProductsOwned.mockResolvedValue([null, null] as never);
      repo.save.mockResolvedValue(makeShortcut() as never);
      vi.mocked(storeService.resolveStoreName).mockResolvedValueOnce("Kiwi");

      await shortcutService.createShortcut("u1", { ...input, store: "kiwi 501" });

      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({ store: "Kiwi" }),
        ["p1", "p2"],
      );
    });

    it("does not save when a product is not owned by the user", async () => {
      products.assertProductsOwned.mockResolvedValue([
        { reason: "PRODUCT_NOT_FOUND", message: "no" },
        null,
      ] as never);

      const [error] = await shortcutService.createShortcut("u1", input);

      expect(error?.reason).toBe("PRODUCT_NOT_FOUND");
      expect(repo.save).not.toHaveBeenCalled();
    });

    it("returns SHORTCUT_DB_ERROR when saving fails", async () => {
      products.assertProductsOwned.mockResolvedValue([null, null] as never);
      repo.save.mockRejectedValue(new Error("boom"));
      const [error] = await shortcutService.createShortcut("u1", input);
      expect(error?.reason).toBe("SHORTCUT_DB_ERROR");
    });
  });

  describe("updateShortcut", () => {
    it("rejects updates to another user's shortcut", async () => {
      repo.getOne.mockResolvedValue(null);
      const [error] = await shortcutService.updateShortcut("u1", "s1", input);
      expect(error?.reason).toBe("SHORTCUT_NOT_FOUND");
      expect(repo.update).not.toHaveBeenCalled();
    });

    it("updates the shortcut and its products", async () => {
      repo.getOne.mockResolvedValue(makeShortcut());
      products.assertProductsOwned.mockResolvedValue([null, null] as never);
      repo.update.mockResolvedValue(makeShortcut() as never);

      const [error] = await shortcutService.updateShortcut("u1", "s1", input);

      expect(error).toBeNull();
      expect(repo.update).toHaveBeenCalledWith(
        "u1",
        "s1",
        expect.objectContaining({ name: "Canteen", price: null }),
        ["p1", "p2"],
      );
    });
  });

  describe("reorderShortcuts", () => {
    it("saves the given order for owned shortcuts", async () => {
      repo.getAll.mockResolvedValue([
        makeShortcut({ id: "a" }),
        makeShortcut({ id: "b" }),
      ]);
      const [error] = await shortcutService.reorderShortcuts("u1", ["b", "a"]);
      expect(error).toBeNull();
      expect(repo.reorder).toHaveBeenCalledWith("u1", ["b", "a"]);
    });

    it("rejects ids the user does not own", async () => {
      repo.getAll.mockResolvedValue([makeShortcut({ id: "a" })]);
      const [error] = await shortcutService.reorderShortcuts("u1", ["x"]);
      expect(error?.reason).toBe("SHORTCUT_NOT_FOUND");
      expect(repo.reorder).not.toHaveBeenCalled();
    });
  });

  describe("deleteShortcut", () => {
    it("soft deletes an owned shortcut", async () => {
      repo.getOne.mockResolvedValue(makeShortcut());
      repo.softDelete.mockResolvedValue([makeShortcut()] as never);
      const [error] = await shortcutService.deleteShortcut("u1", "s1");
      expect(error).toBeNull();
      expect(repo.softDelete).toHaveBeenCalledWith("u1", "s1");
    });

    it("does not delete another user's shortcut", async () => {
      repo.getOne.mockResolvedValue(null);
      const [error] = await shortcutService.deleteShortcut("u1", "s1");
      expect(error?.reason).toBe("SHORTCUT_NOT_FOUND");
      expect(repo.softDelete).not.toHaveBeenCalled();
    });
  });

  describe("applyShortcut", () => {
    const apply = { shortcutId: "s1", transactionId: "t1", productId: "p1" };

    beforeEach(() => {
      repo.getOne.mockResolvedValue(
        makeShortcut({ store: "Circle K", price: "25.00" }),
      );
      transactions.updateTransaction.mockResolvedValue([
        null,
        makeTransaction(),
      ] as any);
    });

    it("only replaces the items of an integration import, keeping its amount", async () => {
      transactions.getTransaction.mockResolvedValue([
        null,
        makeTransaction(),
      ] as any);

      const [error] = await shortcutService.applyShortcut("u1", {
        ...apply,
        price: "10",
      });

      expect(error).toBeNull();
      expect(transactions.updateTransaction).toHaveBeenCalledWith("u1", "t1", {
        transaction: {},
        entries: [
          {
            product: { id: "p1", name: "Energy drink" },
            quantity: "1",
            price: "89.90",
            type: "expense",
            tagIds: [],
          },
        ],
      });
    });

    it("uses the shortcut's store and price for other transactions", async () => {
      transactions.getTransaction.mockResolvedValue([
        null,
        makeTransaction({ source: "manual", store: "Kiwi" }),
      ] as any);

      await shortcutService.applyShortcut("u1", apply);

      const [, , update] = transactions.updateTransaction.mock.calls[0];
      expect(update.transaction).toEqual({ store: "Circle K" });
      expect(update.entries[0].price).toBe("25.00");
    });

    it("keeps the store and uses the given price when the shortcut has neither", async () => {
      repo.getOne.mockResolvedValue(makeShortcut({ store: null, price: null }));
      transactions.getTransaction.mockResolvedValue([
        null,
        makeTransaction({ source: "manual", store: "Kiwi" }),
      ] as any);

      await shortcutService.applyShortcut("u1", { ...apply, price: "42" });

      const [, , update] = transactions.updateTransaction.mock.calls[0];
      expect(update.transaction).toEqual({ store: "Kiwi" });
      expect(update.entries[0].price).toBe("42");
    });

    it("returns SHORTCUT_PRICE_REQUIRED when no price is known", async () => {
      repo.getOne.mockResolvedValue(makeShortcut({ price: null }));
      transactions.getTransaction.mockResolvedValue([
        null,
        makeTransaction({ source: "manual" }),
      ] as any);

      const [error] = await shortcutService.applyShortcut("u1", apply);

      expect(error?.reason).toBe("SHORTCUT_PRICE_REQUIRED");
      expect(transactions.updateTransaction).not.toHaveBeenCalled();
    });

    it("returns SHORTCUT_PRODUCT_NOT_FOUND for a product outside the shortcut", async () => {
      const [error] = await shortcutService.applyShortcut("u1", {
        ...apply,
        productId: "other",
      });

      expect(error?.reason).toBe("SHORTCUT_PRODUCT_NOT_FOUND");
      expect(transactions.getTransaction).not.toHaveBeenCalled();
    });

    it("passes on transaction errors", async () => {
      transactions.getTransaction.mockResolvedValue([
        { reason: "TRANSACTION_UNAUTHORIZED", message: "no" },
        null,
      ] as any);

      const [error] = await shortcutService.applyShortcut("u1", apply);

      expect(error?.reason).toBe("TRANSACTION_UNAUTHORIZED");
      expect(transactions.updateTransaction).not.toHaveBeenCalled();
    });
  });
});
