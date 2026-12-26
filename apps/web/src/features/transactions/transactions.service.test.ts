import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  makeProduct,
  makeTransaction,
  makeEntry,
  makeTag,
} from "../__test-fixtures__";

const { client, rollback, commit } = vi.hoisted(() => ({
  client: {},
  rollback: vi.fn(),
  commit: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  withTransaction: async (callback: (tx: unknown) => Promise<unknown>) => {
    try {
      const result = await callback(client);
      commit();
      return result;
    } catch (error) {
      rollback();
      throw error;
    }
  },
}));

vi.mock("./transactions.repo", () => ({
  transactionRepo: {
    getAll: vi.fn(),
    getByReceipt: vi.fn(),
    unlinkReceipt: vi.fn(),
    getNeedingReview: vi.fn(),
    getKpis: vi.fn(),
    getOne: vi.fn(),
    save: vi.fn(),
    saveEntry: vi.fn(),
    remove: vi.fn(),
    update: vi.fn(),
    updateEntry: vi.fn(),
    removeEntry: vi.fn(),
    saveEntryTagLink: vi.fn(),
    removeAllEntryTagLinks: vi.fn(),
  },
}));

vi.mock("../products/products.service", () => ({
  productService: {
    addProduct: vi.fn(),
    getProduct: vi.fn(),
  },
}));

vi.mock("../tags/tags.service", () => ({
  tagsService: {
    getTag: vi.fn(),
  },
}));

vi.mock("../stores/stores.service", () => ({
  storeService: {
    resolveStoreName: vi.fn(),
  },
}));

import { transactionService } from "./transactions.service";
import { storeService } from "../stores/stores.service";
import { transactionRepo } from "./transactions.repo";
import { productService } from "../products/products.service";
import { tagsService } from "../tags/tags.service";

const mockTransactionRepo = vi.mocked(transactionRepo);
const mockProductService = vi.mocked(productService);
const mockTagsService = vi.mocked(tagsService);
const mockStoreService = vi.mocked(storeService);

beforeEach(() => {
  vi.resetAllMocks();
  mockTagsService.getTag.mockResolvedValue([null, makeTag()] as any);
  mockTransactionRepo.removeAllEntryTagLinks.mockResolvedValue([] as any);
  mockTransactionRepo.saveEntryTagLink.mockResolvedValue([{}] as any);
  mockStoreService.resolveStoreName.mockImplementation(async (_userId, store) => store);
});

// Helper to build a full transaction with entries for getTransaction mock
function makeFullTransaction(overrides: Record<string, unknown> = {}) {
  const entry = makeEntry();
  return makeTransaction({
    entries: [{ ...entry, products: makeProduct() }],
    ...overrides,
  });
}

describe("transactionService", () => {
  describe("getTransactionsNeedingReview", () => {
    it("returns the user's transactions that need review", async () => {
      const txs = [makeTransaction({ needsReview: true })];
      mockTransactionRepo.getNeedingReview.mockResolvedValue(txs as any);

      const [error, data] =
        await transactionService.getTransactionsNeedingReview("user-1");

      expect(error).toBeNull();
      expect(data).toEqual(txs);
      expect(mockTransactionRepo.getNeedingReview).toHaveBeenCalledWith("user-1");
    });

    it("returns TRANSACTION_DB_ERROR when the repo throws", async () => {
      mockTransactionRepo.getNeedingReview.mockRejectedValue(new Error("boom"));

      const [error] =
        await transactionService.getTransactionsNeedingReview("user-1");

      expect(error?.reason).toBe("TRANSACTION_DB_ERROR");
    });
  });

  describe("getTransactions", () => {
    it("returns ok with transactions array on success", async () => {
      const txs = [makeTransaction(), makeTransaction({ id: "tx-2" })];
      mockTransactionRepo.getAll.mockResolvedValue(txs as any);

      const [error, data] = await transactionService.getTransactions("user-1");

      expect(error).toBeNull();
      expect(data).toEqual(txs);
    });

    it("uses current month date range when year/month not provided", async () => {
      mockTransactionRepo.getAll.mockResolvedValue([]);

      await transactionService.getTransactions(
        "user-1",
        undefined,
        undefined,
        new Date("2026-12-31T23:59:00"),
      );

      expect(mockTransactionRepo.getAll).toHaveBeenCalledOnce();
      const [, start, end] = mockTransactionRepo.getAll.mock.calls[0];
      // Start should be the first of the current month
      expect(start).toBe("2026-12-01T00:00:00");
      // The end isn't included
      expect(end).toBe("2027-01-01T00:00:00");
    });

    it("uses specified year and month when both provided", async () => {
      mockTransactionRepo.getAll.mockResolvedValue([]);

      await transactionService.getTransactions("user-1", 2024, 0); // Jan 2024

      const [, start, end] = mockTransactionRepo.getAll.mock.calls[0];
      expect(start).toBe("2024-01-01T00:00:00");
      expect(end).toBe("2024-02-01T00:00:00");
    });

    it("returns ok with empty array when no transactions exist", async () => {
      mockTransactionRepo.getAll.mockResolvedValue([]);

      const [error, data] = await transactionService.getTransactions("user-1");

      expect(error).toBeNull();
      expect(data).toEqual([]);
    });

    it("returns err with TRANSACTION_DB_ERROR when repo throws", async () => {
      mockTransactionRepo.getAll.mockRejectedValue(new Error("DB error"));

      const [error, data] = await transactionService.getTransactions("user-1");

      expect(data).toBeNull();
      expect(error?.reason).toBe("TRANSACTION_DB_ERROR");
    });
  });

  describe("getTransactionKpis", () => {
    it("returns computed kpis from repo aggregates", async () => {
      mockTransactionRepo.getKpis.mockResolvedValue({
        transactionCount: 10,
        totalEntries: 25,
      } as any);

      const [error, data] = await transactionService.getTransactionKpis("user-1", {
        year: 2024,
        month: 0,
      });

      expect(error).toBeNull();
      expect(data).toEqual({
        count: 10,
        averagePerDay: 0.32,
        averageItemsPerTransaction: 2.5,
      });
    });

    it("returns TRANSACTION_DB_ERROR when repo throws", async () => {
      mockTransactionRepo.getKpis.mockRejectedValue(new Error("DB error"));

      const [error, data] = await transactionService.getTransactionKpis("user-1", {});

      expect(data).toBeNull();
      expect(error?.reason).toBe("TRANSACTION_DB_ERROR");
    });
  });

  describe("getTransaction", () => {
    it("returns ok with transaction and mapped entries on success", async () => {
      const entry = makeEntry();
      const tx = makeTransaction({
        entries: [{ ...entry, products: makeProduct() }],
      });
      mockTransactionRepo.getOne.mockResolvedValue(tx as any);

      const [error, data] = await transactionService.getTransaction("user-1", "tx-1");

      expect(error).toBeNull();
      // entries should be mapped with `product` key
      expect(data?.entries[0]).toHaveProperty("product");
    });

    it("returns err with TRANSACTION_NOT_FOUND when repo returns null", async () => {
      mockTransactionRepo.getOne.mockResolvedValue(undefined);

      const [error, data] = await transactionService.getTransaction("user-1", "tx-1");

      expect(data).toBeNull();
      expect(error?.reason).toBe("TRANSACTION_NOT_FOUND");
    });

    it("returns err with TRANSACTION_UNAUTHORIZED when userId doesn't match", async () => {
      const tx = makeTransaction({ userId: "other-user" });
      mockTransactionRepo.getOne.mockResolvedValue(tx as any);

      const [error, data] = await transactionService.getTransaction("user-1", "tx-1");

      expect(data).toBeNull();
      expect(error?.reason).toBe("TRANSACTION_UNAUTHORIZED");
    });

    it("returns err with UNEXPECTED_DB_ERROR when repo throws", async () => {
      mockTransactionRepo.getOne.mockRejectedValue(new Error("DB error"));

      const [error, data] = await transactionService.getTransaction("user-1", "tx-1");

      expect(data).toBeNull();
      expect(error?.reason).toBe("UNEXPECTED_DB_ERROR");
    });
  });

  describe("saveTransaction", () => {
    const baseEntry = {
      product: { id: "product-1", name: "Milk" },
      quantity: "2",
      price: "5",
      type: "expense" as const,
    };

    it("returns ok with saved transaction when all entries save successfully", async () => {
      const tx = makeTransaction();
      const product = makeProduct();
      mockTransactionRepo.save.mockResolvedValue([tx] as any);
      mockProductService.getProduct.mockResolvedValue([null, product] as any);
      mockTransactionRepo.saveEntry.mockResolvedValue([makeEntry()] as any);

      const [error, data] = await transactionService.saveTransaction({
        transaction: {
          userId: "user-1",
          store: "Shop",
          source: "manual",
          date: "2026-12-01T10:00:00",
        },
        entries: [baseEntry],
      });

      expect(error).toBeNull();
      expect(data).toEqual(tx);
    });

    it("saves the merged store name when the store is an alias", async () => {
      mockTransactionRepo.save.mockResolvedValue([makeTransaction()] as any);
      mockProductService.getProduct.mockResolvedValue([null, makeProduct()] as any);
      mockTransactionRepo.saveEntry.mockResolvedValue([makeEntry()] as any);
      mockStoreService.resolveStoreName.mockResolvedValue("Kiwi");

      await transactionService.saveTransaction({
        transaction: { userId: "user-1", store: "KIWI 501", source: "integration", date: "2026-12-01T10:00:00" },
        entries: [baseEntry],
      });

      expect(mockStoreService.resolveStoreName).toHaveBeenCalledWith("user-1", "KIWI 501");
      expect(mockTransactionRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ store: "Kiwi" }),
      );
    });

    it("calculates totalPrice correctly for expense entries", async () => {
      const tx = makeTransaction();
      const product = makeProduct();
      mockTransactionRepo.save.mockResolvedValue([tx] as any);
      mockProductService.getProduct.mockResolvedValue([null, product] as any);
      mockTransactionRepo.saveEntry.mockResolvedValue([makeEntry()] as any);

        await transactionService.saveTransaction({
          transaction: { userId: "user-1", store: "Shop", source: "manual", date: "2026-12-01T10:00:00" },
          entries: [{ product: { id: "p1", name: "Milk" }, quantity: "2", price: "5", type: "expense" }],
        });

      // totalPrice = 0 - 5*2 = -10
      expect(mockTransactionRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ totalPrice: "-10" }),
      );
    });

    it("calculates totalPrice correctly for income entries", async () => {
      const tx = makeTransaction();
      const product = makeProduct();
      mockTransactionRepo.save.mockResolvedValue([tx] as any);
      mockProductService.getProduct.mockResolvedValue([null, product] as any);
      mockTransactionRepo.saveEntry.mockResolvedValue([makeEntry()] as any);

        await transactionService.saveTransaction({
          transaction: { userId: "user-1", store: "Shop", source: "manual", date: "2026-12-01T10:00:00" },
          entries: [{ product: { id: "p1", name: "Salary" }, quantity: "1", price: "1000", type: "income" }],
        });

      // totalPrice = 0 + 1000*1 = 1000
      expect(mockTransactionRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ totalPrice: "1000" }),
      );
    });

    it("calculates totalPrice correctly for mixed expense and income entries", async () => {
      const tx = makeTransaction();
      const product = makeProduct();
      mockTransactionRepo.save.mockResolvedValue([tx] as any);
      mockProductService.getProduct.mockResolvedValue([null, product] as any);
      mockTransactionRepo.saveEntry.mockResolvedValue([makeEntry()] as any);

        await transactionService.saveTransaction({
          transaction: { userId: "user-1", store: "Shop", source: "manual", date: "2026-12-01T10:00:00" },
          entries: [
          { product: { id: "p1", name: "Income" }, quantity: "1", price: "100", type: "income" },
          { product: { id: "p2", name: "Expense" }, quantity: "2", price: "20", type: "expense" },
          ],
        });

      // totalPrice = 100 - 40 = 60
      expect(mockTransactionRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ totalPrice: "60" }),
      );
    });

    it("creates new product via addProduct when entry product.id is null", async () => {
      const tx = makeTransaction();
      const product = makeProduct();
      mockTransactionRepo.save.mockResolvedValue([tx] as any);
      mockProductService.addProduct.mockResolvedValue([null, product] as any);
      mockTransactionRepo.saveEntry.mockResolvedValue([makeEntry()] as any);

        await transactionService.saveTransaction({
          transaction: { userId: "user-1", store: "Shop", source: "manual", date: "2026-12-01T10:00:00" },
          entries: [{ product: { id: null, name: "New Product" }, quantity: "1", price: "10", type: "expense" }],
        });

      expect(mockProductService.addProduct).toHaveBeenCalledWith({
        userId: "user-1",
        name: "New Product",
      });
    });

    it("fetches existing product via getProduct when entry product.id is set", async () => {
      const tx = makeTransaction();
      const product = makeProduct();
      mockTransactionRepo.save.mockResolvedValue([tx] as any);
      mockProductService.getProduct.mockResolvedValue([null, product] as any);
      mockTransactionRepo.saveEntry.mockResolvedValue([makeEntry()] as any);

        await transactionService.saveTransaction({
          transaction: { userId: "user-1", store: "Shop", source: "manual", date: "2026-12-01T10:00:00" },
          entries: [{ product: { id: "product-1", name: "Milk" }, quantity: "1", price: "10", type: "expense" }],
        });

      expect(mockProductService.getProduct).toHaveBeenCalledWith("user-1", "product-1");
    });

    it("returns err with SAVE_TRANSACTION_ERROR when repo save throws", async () => {
      mockTransactionRepo.save.mockRejectedValue(new Error("DB error"));

      const [error] = await transactionService.saveTransaction({
        transaction: { userId: "user-1", store: "Shop", source: "manual", date: "2026-12-01T10:00:00" },
        entries: [baseEntry],
      });

      expect(error?.reason).toBe("SAVE_TRANSACTION_ERROR");
    });

    it("returns err with SAVE_TRANSACTION_NO_RETURNING when repo save returns empty array", async () => {
      mockTransactionRepo.save.mockResolvedValue([]);

      const [error] = await transactionService.saveTransaction({
        transaction: { userId: "user-1", store: "Shop", source: "manual", date: "2026-12-01T10:00:00" },
        entries: [baseEntry],
      });

      expect(error?.reason).toBe("SAVE_TRANSACTION_NO_RETURNING");
    });
  });

  describe("deleteTransaction", () => {
    it("returns ok with removed transactions array on success", async () => {
      const tx = makeFullTransaction();
      mockTransactionRepo.getOne.mockResolvedValue(tx as any);
      mockTransactionRepo.remove.mockResolvedValue([tx] as any);

      const [error, data] = await transactionService.deleteTransaction("user-1", "tx-1");

      expect(error).toBeNull();
      expect(data).toEqual([tx]);
    });

    it("returns err early when getTransaction fails", async () => {
      mockTransactionRepo.getOne.mockResolvedValue(undefined);

      const [error] = await transactionService.deleteTransaction("user-1", "tx-1");

      expect(error?.reason).toBe("TRANSACTION_NOT_FOUND");
      expect(mockTransactionRepo.remove).not.toHaveBeenCalled();
    });

    it("returns err with TRANSACTION_NOT_RETURNED when remove returns empty array", async () => {
      const tx = makeFullTransaction();
      mockTransactionRepo.getOne.mockResolvedValue(tx as any);
      mockTransactionRepo.remove.mockResolvedValue([]);

      const [error] = await transactionService.deleteTransaction("user-1", "tx-1");

      expect(error?.reason).toBe("TRANSACTION_NOT_RETURNED");
    });

    it("returns err with TRANSACTION_DB_ERROR when remove throws", async () => {
      const tx = makeFullTransaction();
      mockTransactionRepo.getOne.mockResolvedValue(tx as any);
      mockTransactionRepo.remove.mockRejectedValue(new Error("DB error"));

      const [error] = await transactionService.deleteTransaction("user-1", "tx-1");

      expect(error?.reason).toBe("TRANSACTION_DB_ERROR");
    });
  });

  describe("updateTransaction", () => {
    beforeEach(() => {
      mockProductService.getProduct.mockResolvedValue([null, makeProduct()] as any);
    });

    const baseUpdateEntry = {
      id: "entry-1",
      product: { id: "product-1", name: "Milk" },
      quantity: "1",
      price: "10",
      type: "expense" as const,
    };

    function setupSuccessfulUpdate() {
      const entry = makeEntry({ id: "entry-1" });
      const tx = makeTransaction({
        entries: [{ ...entry, products: makeProduct() }],
      });
      const product = makeProduct();

      // First call: getTransaction for ownership check
      // Second call: getTransaction for re-fetch
      mockTransactionRepo.getOne.mockResolvedValueOnce(tx as any).mockResolvedValueOnce(tx as any);
      mockTransactionRepo.update.mockResolvedValue([tx] as any);
      mockProductService.getProduct.mockResolvedValue([null, product] as any);
      mockTransactionRepo.updateEntry.mockResolvedValue([entry] as any);

      return { tx, product };
    }

    it("rejects a replacement with a deleted tag before changing the receipt", async () => {
      setupSuccessfulUpdate();
      mockTagsService.getTag.mockResolvedValueOnce([{ reason: "TAG_NOT_FOUND", message: "Missing tag" }, null]);

      const [error] = await transactionService.updateTransaction("user-1", "tx-1", {
        transaction: { receiptScanId: "replacement" },
        entries: [{ ...baseUpdateEntry, id: undefined, tagIds: ["deleted"] }],
      });

      expect(error?.reason).toBe("TAG_NOT_FOUND");
      expect(mockTransactionRepo.update).not.toHaveBeenCalled();
      expect(mockTransactionRepo.removeEntry).not.toHaveBeenCalled();
    });

    it("rolls back the receipt and entries when a tag write fails", async () => {
      setupSuccessfulUpdate();
      mockTransactionRepo.saveEntry.mockResolvedValue([makeEntry({ id: "new" })]);
      mockTransactionRepo.saveEntryTagLink.mockRejectedValueOnce(new Error("Tag was deleted"));

      const [error] = await transactionService.updateTransaction("user-1", "tx-1", {
        transaction: { receiptScanId: "replacement" },
        entries: [{ ...baseUpdateEntry, id: undefined, tagIds: ["tag"] }],
      });

      expect(error?.reason).toBe("SAVE_ENTRY_TAG_ERROR");
      expect(mockTransactionRepo.update).toHaveBeenCalledWith(
        "tx-1", expect.objectContaining({ receiptScanId: "replacement" }), client,
      );
      expect(mockTransactionRepo.removeEntry).toHaveBeenCalledWith("entry-1", client);
      expect(mockTransactionRepo.saveEntry).toHaveBeenCalledWith(expect.anything(), client);
      expect(mockTransactionRepo.removeAllEntryTagLinks).toHaveBeenCalledWith("new", client);
      expect(mockTransactionRepo.saveEntryTagLink).toHaveBeenCalledWith("new", "tag", client);
      expect(rollback).toHaveBeenCalledOnce();
      expect(commit).not.toHaveBeenCalled();
    });

    it("keeps an explicit needsReview instead of clearing it on item changes", async () => {
      setupSuccessfulUpdate();
      mockTransactionRepo.saveEntry.mockResolvedValue([makeEntry()] as any);
      mockTransactionRepo.removeEntry.mockResolvedValue([] as any);

      await transactionService.updateTransaction("user-1", "tx-1", {
        transaction: { needsReview: true },
        entries: [{ ...baseUpdateEntry, id: undefined }],
      });

      expect(mockTransactionRepo.update).toHaveBeenCalledWith(
        "tx-1",
        expect.objectContaining({ needsReview: true }),
        client,
      );
    });

    it("returns ok with re-fetched updated transaction on success", async () => {
      setupSuccessfulUpdate();

      const [error, data] = await transactionService.updateTransaction(
        "user-1",
        "tx-1",
        {
          transaction: { store: "Updated Shop" },
          entries: [baseUpdateEntry],
        },
      );

      expect(error).toBeNull();
      expect(data).toBeDefined();
      expect(mockTransactionRepo.update).toHaveBeenCalledWith(
        "tx-1",
        expect.objectContaining({ needsReview: false }),
        client,
      );
    });

    it("saves the merged store name when the new store is an alias", async () => {
      setupSuccessfulUpdate();
      mockStoreService.resolveStoreName.mockResolvedValue("Kiwi");

      await transactionService.updateTransaction("user-1", "tx-1", {
        transaction: { store: "kiwi 123" },
        entries: [baseUpdateEntry],
      });

      expect(mockTransactionRepo.update).toHaveBeenCalledWith(
        "tx-1",
        expect.objectContaining({ store: "Kiwi" }),
        client,
      );
    });

    it("leaves the store alone when the update doesn't change it", async () => {
      setupSuccessfulUpdate();

      await transactionService.updateTransaction("user-1", "tx-1", {
        transaction: {},
        entries: [baseUpdateEntry],
      });

      expect(mockStoreService.resolveStoreName).not.toHaveBeenCalled();
      expect(mockTransactionRepo.update.mock.calls[0][1]).not.toHaveProperty("store");
    });

    it("returns err early when getTransaction fails", async () => {
      mockTransactionRepo.getOne.mockResolvedValue(undefined);

      const [error] = await transactionService.updateTransaction("user-1", "tx-1", {
        transaction: {},
        entries: [baseUpdateEntry],
      });

      expect(error?.reason).toBe("TRANSACTION_NOT_FOUND");
      expect(mockTransactionRepo.update).not.toHaveBeenCalled();
    });

    it("returns err with INVALID_ENTRY_IDS when entry ID doesn't belong to transaction", async () => {
      const entry = makeEntry({ id: "entry-1" });
      const tx = makeTransaction({
        entries: [{ ...entry, products: makeProduct() }],
      });
      mockTransactionRepo.getOne.mockResolvedValue(tx as any);

      const [error] = await transactionService.updateTransaction("user-1", "tx-1", {
        transaction: {},
        entries: [{ ...baseUpdateEntry, id: "foreign-entry-id" }],
      });

      expect(error?.reason).toBe("INVALID_ENTRY_IDS");
    });

    it("deletes entries absent from update payload", async () => {
      const entry1 = makeEntry({ id: "entry-1" });
      const entry2 = makeEntry({ id: "entry-2" });
      const tx = makeTransaction({
        entries: [
          { ...entry1, products: makeProduct() },
          { ...entry2, products: makeProduct() },
        ],
      });
      const product = makeProduct();

      mockTransactionRepo.getOne
        .mockResolvedValueOnce(tx as any)
        .mockResolvedValueOnce(tx as any);
      mockTransactionRepo.update.mockResolvedValue([tx] as any);
      mockTransactionRepo.removeEntry.mockResolvedValue([entry2] as any);
      mockProductService.getProduct.mockResolvedValue([null, product] as any);
      mockTransactionRepo.updateEntry.mockResolvedValue([entry1] as any);

      await transactionService.updateTransaction("user-1", "tx-1", {
        transaction: {},
        // only include entry-1, so entry-2 should be deleted
        entries: [{ ...baseUpdateEntry, id: "entry-1" }],
      });

      expect(mockTransactionRepo.removeEntry).toHaveBeenCalledWith("entry-2", client);
    });

    it("does not call removeEntry for entries still in update payload", async () => {
      setupSuccessfulUpdate();

      await transactionService.updateTransaction("user-1", "tx-1", {
        transaction: {},
        entries: [baseUpdateEntry], // entry-1 is in payload
      });

      expect(mockTransactionRepo.removeEntry).not.toHaveBeenCalled();
    });

    it("calls saveEntry for new entries without id", async () => {
      const entry = makeEntry({ id: "entry-1" });
      const tx = makeTransaction({
        entries: [{ ...entry, products: makeProduct() }],
      });
      const product = makeProduct();

      mockTransactionRepo.getOne
        .mockResolvedValueOnce(tx as any)
        .mockResolvedValueOnce(tx as any);
      mockTransactionRepo.update.mockResolvedValue([tx] as any);
      mockTransactionRepo.removeEntry.mockResolvedValue([entry] as any);
      mockProductService.addProduct.mockResolvedValue([null, product] as any);
      mockTransactionRepo.saveEntry.mockResolvedValue([entry] as any);

      // existing entry-1 not in payload (gets deleted), new entry without id
        await transactionService.updateTransaction("user-1", "tx-1", {
          transaction: {},
          entries: [
          { product: { id: null, name: "New Item" }, quantity: "1", price: "5", type: "expense" },
          ],
        });

      expect(mockTransactionRepo.saveEntry).toHaveBeenCalled();
      expect(mockProductService.addProduct).toHaveBeenCalled();
    });

    it("calls updateEntry for entries with existing id", async () => {
      setupSuccessfulUpdate();

      await transactionService.updateTransaction("user-1", "tx-1", {
        transaction: {},
        entries: [baseUpdateEntry], // has id: "entry-1"
      });

      expect(mockTransactionRepo.updateEntry).toHaveBeenCalledWith("entry-1", expect.anything(), client);
      expect(mockTransactionRepo.getOne).toHaveBeenLastCalledWith("tx-1", client);
      expect(commit).toHaveBeenCalledOnce();
    });

    it("returns err with UPDATE_TRANSACTION_NO_RETURNING when repo update returns empty array", async () => {
      const entry = makeEntry({ id: "entry-1" });
      const tx = makeTransaction({
        entries: [{ ...entry, products: makeProduct() }],
      });
      mockTransactionRepo.getOne.mockResolvedValue(tx as any);
      mockTransactionRepo.update.mockResolvedValue([]);

      const [error] = await transactionService.updateTransaction("user-1", "tx-1", {
        transaction: {},
        entries: [baseUpdateEntry],
      });

      expect(error?.reason).toBe("UPDATE_TRANSACTION_NO_RETURNING");
    });

    it("returns err with UPDATE_TRANSACTION_ERROR when repo update throws", async () => {
      const entry = makeEntry({ id: "entry-1" });
      const tx = makeTransaction({
        entries: [{ ...entry, products: makeProduct() }],
      });
      mockTransactionRepo.getOne.mockResolvedValue(tx as any);
      mockTransactionRepo.update.mockRejectedValue(new Error("DB error"));

      const [error] = await transactionService.updateTransaction("user-1", "tx-1", {
        transaction: {},
        entries: [baseUpdateEntry],
      });

      expect(error?.reason).toBe("UPDATE_TRANSACTION_ERROR");
    });

    it("returns err when removeEntry throws", async () => {
      const entry1 = makeEntry({ id: "entry-1" });
      const entry2 = makeEntry({ id: "entry-2" });
      const tx = makeTransaction({
        entries: [
          { ...entry1, products: makeProduct() },
          { ...entry2, products: makeProduct() },
        ],
      });
      const product = makeProduct();

      mockTransactionRepo.getOne
        .mockResolvedValueOnce(tx as any)
        .mockResolvedValueOnce(tx as any);
      mockTransactionRepo.update.mockResolvedValue([tx] as any);
      mockTransactionRepo.removeEntry.mockRejectedValue(new Error("Delete failed"));
      mockProductService.getProduct.mockResolvedValue([null, product] as any);
      mockTransactionRepo.updateEntry.mockResolvedValue([entry1] as any);

      const [error] = await transactionService.updateTransaction("user-1", "tx-1", {
        transaction: {},
        entries: [{ ...baseUpdateEntry, id: "entry-1" }],
      });

      expect(error?.reason).toBe("REMOVE_ENTRY_ERROR");
    });
  });
});


describe("getByReceipt", () => {
  it("returns every matching transaction for the current user", async () => {
    const rows = [makeTransaction({ id: "one" }), makeTransaction({ id: "two" })];
    mockTransactionRepo.getByReceipt.mockResolvedValueOnce(rows);
    expect(await transactionService.getByReceipt("user-1", "scan-1")).toEqual([null, rows]);
    expect(mockTransactionRepo.getByReceipt).toHaveBeenCalledWith("user-1", "scan-1");
  });

  it("distinguishes an empty list from a failed lookup", async () => {
    mockTransactionRepo.getByReceipt.mockResolvedValueOnce([]).mockRejectedValueOnce(new Error());
    expect(await transactionService.getByReceipt("user-1", "scan-1")).toEqual([null, []]);
    const [error] = await transactionService.getByReceipt("user-1", "scan-1");
    expect(error?.reason).toBe("RECEIPT_TRANSACTIONS_LOAD_FAILED");
  });
});

describe("unlinkReceipt", () => {
  it("only unlinks the deleted scan for the current user", async () => {
    const [error] = await transactionService.unlinkReceipt("user-1", "scan-1");
    expect(error).toBeNull();
    expect(mockTransactionRepo.unlinkReceipt).toHaveBeenCalledWith("user-1", "scan-1");
  });

  it("reports failed cleanup", async () => {
    mockTransactionRepo.unlinkReceipt.mockRejectedValueOnce(new Error("DB unavailable"));
    const [error] = await transactionService.unlinkReceipt("user-1", "scan-1");
    expect(error?.reason).toBe("UNLINK_RECEIPT_FAILED");
  });
});
