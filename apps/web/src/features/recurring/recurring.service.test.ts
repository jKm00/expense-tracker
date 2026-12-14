import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { makeProduct, makeRecurring } from "../__test-fixtures__";

vi.mock("./recurring.repo", () => ({
  recurringRepo: {
    getAll: vi.fn(),
    getOne: vi.fn(),
    save: vi.fn(),
    update: vi.fn(),
    softDelete: vi.fn(),
    getActiveRecurringForDate: vi.fn(),
    hasTransactionForDate: vi.fn(),
  },
}));

vi.mock("../transactions/transactions.service", () => ({
  transactionService: {
    saveTransaction: vi.fn(),
  },
}));

vi.mock("@/config/env", () => ({
  env: {
    RECURRING_JOB_TOKEN: "test-job-token",
  },
}));

vi.mock("../products/products.service", () => ({
  productService: {
    addProduct: vi.fn(),
    getProduct: vi.fn(),
  },
}));

vi.mock("../stores/stores.service", () => ({
  storeService: {
    resolveStoreName: vi.fn(),
  },
}));

import { recurringService } from "./recurring.service";
import { storeService } from "../stores/stores.service";
import { recurringRepo } from "./recurring.repo";
import { productService } from "../products/products.service";
import { transactionService } from "../transactions/transactions.service";

const mockRecurringRepo = vi.mocked(recurringRepo);
const mockProductService = vi.mocked(productService);
const mockTransactionService = vi.mocked(transactionService);

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(storeService.resolveStoreName).mockImplementation(
    async (_userId, store) => store,
  );
});

const baseCreateData = {
  price: "9.99",
  interval: "monthly" as const,
  type: "expense" as const,
  start: new Date("2024-01-01"),
  end: null,
  isActive: true,
  product: { id: null as string | null, name: "Netflix" },
};

describe("recurringService", () => {
  describe("getRecurrings", () => {
    it("returns ok with array of recurring transactions on success", async () => {
      const items = [makeRecurring(), makeRecurring({ id: "rec-2" })];
      mockRecurringRepo.getAll.mockResolvedValue(items as any);

      const [error, data] = await recurringService.getRecurrings("user-1");

      expect(error).toBeNull();
      expect(data).toEqual(items);
    });

    it("returns ok with empty array when user has none", async () => {
      mockRecurringRepo.getAll.mockResolvedValue([]);

      const [error, data] = await recurringService.getRecurrings("user-1");

      expect(error).toBeNull();
      expect(data).toEqual([]);
    });

    it("returns err with RECURRING_DB_ERROR when repo throws", async () => {
      mockRecurringRepo.getAll.mockRejectedValue(new Error("DB error"));

      const [error, data] = await recurringService.getRecurrings("user-1");

      expect(data).toBeNull();
      expect(error?.reason).toBe("RECURRING_DB_ERROR");
    });
  });

  describe("getRecurring", () => {
    it("returns ok with recurring transaction when found and owned", async () => {
      const item = makeRecurring({ products: makeProduct({ userId: "user-1" }) });
      mockRecurringRepo.getOne.mockResolvedValue(item as any);

      const [error, data] = await recurringService.getRecurring("user-1", "rec-1");

      expect(error).toBeNull();
      expect(data).toEqual(item);
    });

    it("returns err with RECURRING_NOT_FOUND when repo returns null", async () => {
      mockRecurringRepo.getOne.mockResolvedValue(undefined);

      const [error, data] = await recurringService.getRecurring("user-1", "rec-1");

      expect(data).toBeNull();
      expect(error?.reason).toBe("RECURRING_NOT_FOUND");
    });

    it("returns err with RECURRING_NOT_FOUND when deletedAt is set", async () => {
      const item = makeRecurring({
        deletedAt: new Date(),
        products: makeProduct({ userId: "user-1" }),
      });
      mockRecurringRepo.getOne.mockResolvedValue(item as any);

      const [error, data] = await recurringService.getRecurring("user-1", "rec-1");

      expect(data).toBeNull();
      expect(error?.reason).toBe("RECURRING_NOT_FOUND");
    });

    it("returns err with RECURRING_UNAUTHORIZED when products is null", async () => {
      const item = makeRecurring({ deletedAt: null, products: null });
      mockRecurringRepo.getOne.mockResolvedValue(item as any);

      const [error, data] = await recurringService.getRecurring("user-1", "rec-1");

      expect(data).toBeNull();
      expect(error?.reason).toBe("RECURRING_UNAUTHORIZED");
    });

    it("returns err with RECURRING_UNAUTHORIZED when products.userId doesn't match", async () => {
      const item = makeRecurring({ products: makeProduct({ userId: "other-user" }) });
      mockRecurringRepo.getOne.mockResolvedValue(item as any);

      const [error, data] = await recurringService.getRecurring("user-1", "rec-1");

      expect(data).toBeNull();
      expect(error?.reason).toBe("RECURRING_UNAUTHORIZED");
    });

    it("returns err with RECURRING_DB_ERROR when repo throws", async () => {
      mockRecurringRepo.getOne.mockRejectedValue(new Error("DB error"));

      const [error, data] = await recurringService.getRecurring("user-1", "rec-1");

      expect(data).toBeNull();
      expect(error?.reason).toBe("RECURRING_DB_ERROR");
    });
  });

  describe("createRecurring", () => {
    it("creates new product and saves when product.id is null", async () => {
      const product = makeProduct();
      const item = makeRecurring();
      mockProductService.addProduct.mockResolvedValue([null, product] as any);
      mockRecurringRepo.save.mockResolvedValue([item] as any);

      const [error, data] = await recurringService.createRecurring("user-1", {
        ...baseCreateData,
        product: { id: null, name: "Netflix" },
      });

      expect(error).toBeNull();
      expect(data).toEqual(item);
      expect(mockProductService.addProduct).toHaveBeenCalledWith({
        userId: "user-1",
        name: "Netflix",
      });
    });

    it("saves no store when none is given, so the product name is used", async () => {
      mockProductService.addProduct.mockResolvedValue([null, makeProduct()] as any);
      mockRecurringRepo.save.mockResolvedValue([makeRecurring()] as any);

      await recurringService.createRecurring("user-1", { ...baseCreateData, store: "  " });

      expect(mockRecurringRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ store: null }),
      );
      expect(storeService.resolveStoreName).not.toHaveBeenCalled();
    });

    it("saves the given store, using the merged name for an alias", async () => {
      mockProductService.addProduct.mockResolvedValue([null, makeProduct()] as any);
      mockRecurringRepo.save.mockResolvedValue([makeRecurring()] as any);
      vi.mocked(storeService.resolveStoreName).mockResolvedValueOnce("Telia");

      await recurringService.createRecurring("user-1", {
        ...baseCreateData,
        store: " telia norge ",
      });

      expect(storeService.resolveStoreName).toHaveBeenCalledWith("user-1", "telia norge");
      expect(mockRecurringRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ store: "Telia" }),
      );
    });

    it("fetches existing product and saves when product.id provided", async () => {
      const product = makeProduct();
      const item = makeRecurring();
      mockProductService.getProduct.mockResolvedValue([null, product] as any);
      mockRecurringRepo.save.mockResolvedValue([item] as any);

      const [error, data] = await recurringService.createRecurring("user-1", {
        ...baseCreateData,
        product: { id: "product-1", name: "Netflix" },
      });

      expect(error).toBeNull();
      expect(data).toEqual(item);
      expect(mockProductService.getProduct).toHaveBeenCalledWith("user-1", "product-1");
    });

    it("returns err propagating productService error when product resolution fails", async () => {
      mockProductService.addProduct.mockResolvedValue([
        { reason: "UNEXPECTED_DB_ERROR", message: "failed" },
        null,
      ] as any);

      const [error] = await recurringService.createRecurring("user-1", baseCreateData);

      expect(error?.reason).toBe("UNEXPECTED_DB_ERROR");
      expect(mockRecurringRepo.save).not.toHaveBeenCalled();
    });

    it("returns err with RECURRING_NOT_RETURNED when repo save returns empty array", async () => {
      const product = makeProduct();
      mockProductService.addProduct.mockResolvedValue([null, product] as any);
      mockRecurringRepo.save.mockResolvedValue([]);

      const [error] = await recurringService.createRecurring("user-1", baseCreateData);

      expect(error?.reason).toBe("RECURRING_NOT_RETURNED");
    });

    it("returns err with RECURRING_DB_ERROR when repo save throws", async () => {
      const product = makeProduct();
      mockProductService.addProduct.mockResolvedValue([null, product] as any);
      mockRecurringRepo.save.mockRejectedValue(new Error("DB error"));

      const [error] = await recurringService.createRecurring("user-1", baseCreateData);

      expect(error?.reason).toBe("RECURRING_DB_ERROR");
    });
  });

  describe("updateRecurring", () => {
    function setupGetRecurring() {
      const item = makeRecurring({ products: makeProduct({ userId: "user-1" }) });
      mockRecurringRepo.getOne.mockResolvedValue(item as any);
      return item;
    }

    it("returns ok with updated recurring on success (no product change)", async () => {
      setupGetRecurring();
      const updated = makeRecurring({ price: "19.99" });
      mockRecurringRepo.update.mockResolvedValue([updated] as any);

      const [error, data] = await recurringService.updateRecurring("user-1", "rec-1", {
        price: "19.99",
      });

      expect(error).toBeNull();
      expect(data).toEqual(updated);
      expect(mockProductService.getProduct).not.toHaveBeenCalled();
    });

    it("updates the store, and clears it when emptied", async () => {
      setupGetRecurring();
      mockRecurringRepo.update.mockResolvedValue([makeRecurring()] as any);

      await recurringService.updateRecurring("user-1", "rec-1", { store: "Telia" });
      await recurringService.updateRecurring("user-1", "rec-1", { store: "" });

      expect(mockRecurringRepo.update).toHaveBeenNthCalledWith(1, "rec-1", { store: "Telia" });
      expect(mockRecurringRepo.update).toHaveBeenNthCalledWith(2, "rec-1", { store: null });
    });

    it("leaves the store alone when the update doesn't include it", async () => {
      setupGetRecurring();
      mockRecurringRepo.update.mockResolvedValue([makeRecurring()] as any);

      await recurringService.updateRecurring("user-1", "rec-1", { price: "5" });

      expect(mockRecurringRepo.update.mock.calls[0][1]).not.toHaveProperty("store");
    });

    it("resolves and updates productId when data.product provided", async () => {
      setupGetRecurring();
      const newProduct = makeProduct({ id: "product-2" });
      const updated = makeRecurring({ productId: "product-2" });
      mockProductService.getProduct.mockResolvedValue([null, newProduct] as any);
      mockRecurringRepo.update.mockResolvedValue([updated] as any);

      const [error] = await recurringService.updateRecurring("user-1", "rec-1", {
        product: { id: "product-2", name: "Spotify" },
      });

      expect(error).toBeNull();
      expect(mockRecurringRepo.update).toHaveBeenCalledWith(
        "rec-1",
        expect.objectContaining({ productId: "product-2" }),
      );
    });

    it("returns err early when getRecurring fails", async () => {
      mockRecurringRepo.getOne.mockResolvedValue(undefined);

      const [error] = await recurringService.updateRecurring("user-1", "rec-1", {
        price: "19.99",
      });

      expect(error?.reason).toBe("RECURRING_NOT_FOUND");
      expect(mockRecurringRepo.update).not.toHaveBeenCalled();
    });

    it("returns err propagating product resolution error when updating product", async () => {
      setupGetRecurring();
      mockProductService.getProduct.mockResolvedValue([
        { reason: "PRODUCT_NOT_FOUND", message: "not found" },
        null,
      ] as any);

      const [error] = await recurringService.updateRecurring("user-1", "rec-1", {
        product: { id: "bad-id", name: "Bad" },
      });

      expect(error?.reason).toBe("PRODUCT_NOT_FOUND");
      expect(mockRecurringRepo.update).not.toHaveBeenCalled();
    });

    it("returns err with RECURRING_UPDATE_FAILED when repo update returns empty array", async () => {
      setupGetRecurring();
      mockRecurringRepo.update.mockResolvedValue([]);

      const [error] = await recurringService.updateRecurring("user-1", "rec-1", {
        price: "19.99",
      });

      expect(error?.reason).toBe("RECURRING_UPDATE_FAILED");
    });

    it("returns err with RECURRING_DB_ERROR when repo update throws", async () => {
      setupGetRecurring();
      mockRecurringRepo.update.mockRejectedValue(new Error("DB error"));

      const [error] = await recurringService.updateRecurring("user-1", "rec-1", {
        price: "19.99",
      });

      expect(error?.reason).toBe("RECURRING_DB_ERROR");
    });

    it("does not include productId in update payload when data.product absent", async () => {
      setupGetRecurring();
      const updated = makeRecurring();
      mockRecurringRepo.update.mockResolvedValue([updated] as any);

      await recurringService.updateRecurring("user-1", "rec-1", {
        price: "19.99",
      });

      const updateArg = mockRecurringRepo.update.mock.calls[0][1];
      expect(updateArg).not.toHaveProperty("productId");
    });
  });

  describe("deleteRecurring", () => {
    it("returns ok with soft-deleted recurring on success", async () => {
      const item = makeRecurring({ products: makeProduct({ userId: "user-1" }) });
      const deleted = makeRecurring({ deletedAt: new Date() });
      mockRecurringRepo.getOne.mockResolvedValue(item as any);
      mockRecurringRepo.softDelete.mockResolvedValue([deleted] as any);

      const [error, data] = await recurringService.deleteRecurring("user-1", "rec-1");

      expect(error).toBeNull();
      expect(data).toEqual(deleted);
    });

    it("returns err early when getRecurring fails", async () => {
      mockRecurringRepo.getOne.mockResolvedValue(undefined);

      const [error] = await recurringService.deleteRecurring("user-1", "rec-1");

      expect(error?.reason).toBe("RECURRING_NOT_FOUND");
      expect(mockRecurringRepo.softDelete).not.toHaveBeenCalled();
    });

    it("returns err with RECURRING_DELETE_FAILED when softDelete returns empty array", async () => {
      const item = makeRecurring({ products: makeProduct({ userId: "user-1" }) });
      mockRecurringRepo.getOne.mockResolvedValue(item as any);
      mockRecurringRepo.softDelete.mockResolvedValue([]);

      const [error] = await recurringService.deleteRecurring("user-1", "rec-1");

      expect(error?.reason).toBe("RECURRING_DELETE_FAILED");
    });

    it("returns err with RECURRING_DB_ERROR when softDelete throws", async () => {
      const item = makeRecurring({ products: makeProduct({ userId: "user-1" }) });
      mockRecurringRepo.getOne.mockResolvedValue(item as any);
      mockRecurringRepo.softDelete.mockRejectedValue(new Error("DB error"));

      const [error] = await recurringService.deleteRecurring("user-1", "rec-1");

      expect(error?.reason).toBe("RECURRING_DB_ERROR");
    });
  });

  describe("processRecurringJob", () => {
    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date("2024-05-15T10:00:00.000Z"));
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("returns JOB_UNAUTHORIZED when token is invalid", async () => {
      const [error, data] = await recurringService.processRecurringJob("wrong-token");

      expect(data).toBeNull();
      expect(error?.reason).toBe("JOB_UNAUTHORIZED");
      expect(mockRecurringRepo.getActiveRecurringForDate).not.toHaveBeenCalled();
    });

    it("creates transaction for due item with store=product and description=interval", async () => {
      mockRecurringRepo.getActiveRecurringForDate.mockResolvedValue([
        {
          recurring: makeRecurring({
            interval: "monthly",
            start: new Date("2024-01-15T12:00:00.000Z"),
            price: "49.90",
            type: "expense",
          }) as any,
          userId: "user-1",
          productName: "nito",
        },
      ] as any);
      mockRecurringRepo.hasTransactionForDate.mockResolvedValue(false);
      mockTransactionService.saveTransaction.mockResolvedValue([
        null,
        makeRecurring(),
      ] as any);

      const [error, data] = await recurringService.processRecurringJob("test-job-token");

      expect(error).toBeNull();
      expect(data).toEqual({ created: 1, skipped: 0, date: "2024-05-15" });
      expect(mockTransactionService.saveTransaction).toHaveBeenCalledWith({
        transaction: expect.objectContaining({
          userId: "user-1",
          source: "recurring",
          recurringId: "rec-1",
          store: "nito",
          description: "monthly",
        }),
        entries: [
          {
            product: { id: "product-1", name: "nito" },
            quantity: "1",
            price: "49.9",
            type: "expense",
            tagIds: [],
          },
        ],
      });
    });

    it("uses the recurring item's store when it has one", async () => {
      mockRecurringRepo.getActiveRecurringForDate.mockResolvedValue([
        {
          recurring: makeRecurring({
            interval: "monthly",
            start: new Date("2024-01-15T12:00:00.000Z"),
            store: "Telia",
          }),
          userId: "user-1",
          productName: "Mobile plan",
        },
      ] as any);
      mockRecurringRepo.hasTransactionForDate.mockResolvedValue(false);
      mockTransactionService.saveTransaction.mockResolvedValue([null, makeRecurring()] as any);

      await recurringService.processRecurringJob("test-job-token");

      expect(mockTransactionService.saveTransaction).toHaveBeenCalledWith(
        expect.objectContaining({
          transaction: expect.objectContaining({ store: "Telia" }),
        }),
      );
    });

    it("creates a transaction for each recurring item sharing a product", async () => {
      const start = new Date("2024-01-15T12:00:00.000Z");
      mockRecurringRepo.getActiveRecurringForDate.mockResolvedValue([
        { recurring: makeRecurring({ id: "rec-1", start }), userId: "user-1", productName: "Netflix" },
        { recurring: makeRecurring({ id: "rec-2", start }), userId: "user-1", productName: "Netflix" },
      ] as any);
      mockRecurringRepo.hasTransactionForDate.mockResolvedValue(false);
      mockTransactionService.saveTransaction.mockResolvedValue([null, makeRecurring()] as any);

      const [error, data] = await recurringService.processRecurringJob("test-job-token");

      expect(error).toBeNull();
      expect(data?.created).toBe(2);
      expect(mockRecurringRepo.hasTransactionForDate).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({ recurringId: "rec-2", productId: "product-1" }),
      );
    });

    it("skips non-due and already-existing transactions", async () => {
      mockRecurringRepo.getActiveRecurringForDate.mockResolvedValue([
        {
          recurring: makeRecurring({
            interval: "monthly",
            start: new Date("2024-01-14T12:00:00.000Z"),
          }) as any,
          userId: "user-1",
          productName: "not-due",
        },
        {
          recurring: makeRecurring({
            id: "rec-2",
            productId: "product-2",
            interval: "monthly",
            start: new Date("2024-01-15T12:00:00.000Z"),
          }) as any,
          userId: "user-1",
          productName: "already-created",
        },
      ] as any);
      mockRecurringRepo.hasTransactionForDate.mockResolvedValue(true);

      const [error, data] = await recurringService.processRecurringJob("test-job-token");

      expect(error).toBeNull();
      expect(data).toEqual({ created: 0, skipped: 2, date: "2024-05-15" });
      expect(mockTransactionService.saveTransaction).not.toHaveBeenCalled();
    });

    it("returns RECURRING_JOB_SAVE_FAILED when transaction save fails", async () => {
      mockRecurringRepo.getActiveRecurringForDate.mockResolvedValue([
        {
          recurring: makeRecurring({
            interval: "monthly",
            start: new Date("2024-01-15T12:00:00.000Z"),
          }) as any,
          userId: "user-1",
          productName: "nito",
        },
      ] as any);
      mockRecurringRepo.hasTransactionForDate.mockResolvedValue(false);
      mockTransactionService.saveTransaction.mockResolvedValue([
        { reason: "SAVE_TRANSACTION_ERROR", message: "fail" },
        null,
      ] as any);

      const [error, data] = await recurringService.processRecurringJob("test-job-token");

      expect(data).toBeNull();
      expect(error?.reason).toBe("RECURRING_JOB_SAVE_FAILED");
    });

    it("returns RECURRING_DB_ERROR when fetching active recurring fails", async () => {
      mockRecurringRepo.getActiveRecurringForDate.mockRejectedValue(new Error("DB down"));

      const [error, data] = await recurringService.processRecurringJob("test-job-token");

      expect(data).toBeNull();
      expect(error?.reason).toBe("RECURRING_DB_ERROR");
    });
  });
});
