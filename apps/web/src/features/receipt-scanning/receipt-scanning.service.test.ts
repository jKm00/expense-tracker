import { beforeEach, describe, expect, it, vi } from "vitest";
import { awsScanApi, ScanNotFoundError } from "./aws-scan-api";
import { transactionService } from "../transactions/transactions.service";
import { makeTransaction, makeProduct } from "../__test-fixtures__";

vi.mock("../products/products.service", () => ({
  productService: {
    getProducts: vi.fn(),
    getProduct: vi.fn(),
    addProduct: vi.fn(),
  },
}));

vi.mock("../shopping/shopping.service", () => ({
  shoppingService: {
    getShoppingList: vi.fn(),
    completeShopping: vi.fn(),
  },
}));

vi.mock("../transactions/transactions.service", () => ({
  transactionService: {
    unlinkReceipt: vi.fn(),
    getTransaction: vi.fn(),
    saveTransaction: vi.fn(),
    updateTransaction: vi.fn(),
  },
}));

vi.mock("./receipt-scanning.repo", () => ({
  receiptScanningRepo: {
    withScanLock: vi.fn((_id, run) => run()),
    getMappingsByNames: vi.fn(),
  },
}));

vi.mock("./aws-scan-api", () => ({
  awsScanApi: { request: vi.fn() },
  ScanNotFoundError: class extends Error {},
}));

vi.mock("./receipt-mappings.service", () => ({
  receiptMappingsService: {
    upsertMapping: vi.fn(),
  },
}));

import { productService } from "../products/products.service";
import { shoppingService } from "../shopping/shopping.service";
import { receiptMappingsService } from "./receipt-mappings.service";
import { receiptScanningRepo } from "./receipt-scanning.repo";
import { receiptScanningService } from "./receipt-scanning.service";

const mockProductService = vi.mocked(productService);
const mockShoppingService = vi.mocked(shoppingService);
const mockReceiptScanningRepo = vi.mocked(receiptScanningRepo);

function makeReceipt(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    store: "Store",
    date: "2026-08-03",
    total: "20.00",
    confidence: 0.95,
    warnings: [],
    items: [
      {
        name: "PEPSI MAX 4X1.5L",
        quantity: "1",
        unitPrice: "20.00",
        lineTotal: "20.00",
        confidence: 0.9,
      },
    ],
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mockProductService.getProducts.mockResolvedValue([null, [makeProduct({ id: "product-1", name: "Pepsi", aliases: [] })]] as any);
  mockReceiptScanningRepo.getMappingsByNames.mockResolvedValue([] as any);
  mockShoppingService.getShoppingList.mockResolvedValue([null, { id: "list-1", items: [] }] as any);
});

describe("receiptScanningService.matchExtractedReceipt", () => {
  it("matches extracted receipt items with stored receipt mappings", async () => {
    const product = makeProduct({ id: "product-1", name: "Pepsi", aliases: [] });
    mockProductService.getProducts.mockResolvedValue([null, [product]] as any);
    mockReceiptScanningRepo.getMappingsByNames.mockResolvedValue([
      {
        id: "mapping-1",
        userId: "user-1",
        productId: "product-1",
        itemName: "PEPSI MAX 4X1.5L",
        normalizedItemName: "pepsi max 4x15l",
        confirmationCount: 1,
        lastConfirmedAt: new Date("2026-01-01"),
        createdAt: new Date("2026-01-01"),
        updatedAt: new Date("2026-01-01"),
      },
    ] as any);

    const [error, result] = await receiptScanningService.matchExtractedReceipt("user-1", {
      receipt: makeReceipt(),
      mode: "transaction",
    });

    expect(error).toBeNull();
    expect(mockReceiptScanningRepo.getMappingsByNames).toHaveBeenCalledWith("user-1", ["pepsi max 4x15l"]);
    expect(result?.lines[0].product).toEqual({ id: "product-1", name: "Pepsi" });
    expect(result?.parsedDate).toBe("2026-08-03T00:00:00");
  });

  it.each([
    ["05.12.26", "2026-12-05T00:00:00"],
    ["13.12.2026", "2026-12-13T00:00:00"],
    ["11/12/2026 14:33", "2026-12-11T14:33:00"],
    ["31.02.2026", undefined],
    ["no date here", undefined],
  ])("parses receipt date %s", async (date, expected) => {
    const [, result] = await receiptScanningService.matchExtractedReceipt("user-1", {
      receipt: makeReceipt({ date }),
      mode: "transaction",
    });

    expect(result?.parsedDate).toEqual(expected);
  });

  it("uses checked shopping items when matching checkout scans", async () => {
    const product = makeProduct({ id: "product-1", name: "Pepsi", aliases: [] });
    mockProductService.getProducts.mockResolvedValue([null, [product]] as any);
    mockShoppingService.getShoppingList.mockResolvedValue([
      null,
      {
        id: "list-1",
        items: [
          {
            id: "shopping-item-1",
            shoppingListId: "list-1",
            productId: "product-1",
            checked: true,
            createdAt: new Date("2026-01-01"),
            updatedAt: new Date("2026-01-01"),
            product,
          },
        ],
      },
    ] as any);

    const [error, result] = await receiptScanningService.matchExtractedReceipt("user-1", {
      receipt: makeReceipt({ items: [{ name: "Pepsi", quantity: "1", unitPrice: "20.00", lineTotal: "20.00", confidence: 0.9 }] }),
      mode: "shopping-checkout",
    });

    expect(error).toBeNull();
    expect(mockShoppingService.getShoppingList).toHaveBeenCalledWith("user-1");
    expect(result?.lines[0]).toMatchObject({
      product: { id: "product-1", name: "Pepsi" },
      shoppingItemId: "shopping-item-1",
      suggestions: [],
    });
  });

  it("returns an expected error when products cannot be loaded", async () => {
    mockProductService.getProducts.mockResolvedValue([{ reason: "PRODUCTS_FAILED", message: "Nope" }, null] as any);

    const [error, result] = await receiptScanningService.matchExtractedReceipt("user-1", {
      receipt: makeReceipt(),
      mode: "transaction",
    });

    expect(result).toBeNull();
    expect(error).toMatchObject({
      reason: "SCAN_PRODUCTS_LOAD_FAILED",
      message: "Could not load products for receipt matching.",
    });
  });
});


describe("saved receipt links", () => {
  const completed = { userId: "user-1", scanId: "scan-1", status: "completed" };
  const draft = { scanId: "scan-1", date: "2026-12-01T10:00:00", entries: [], transactionId: "tx-1", keepUncheckedItems: true };

  it.each([
    { ...completed, userId: "someone-else" },
    { ...completed, scanId: "another-scan" },
    { ...completed, status: "processing" },
    { ...completed, status: "failed" },
  ])("rejects unavailable scans before changing the transaction: %j", async (scan) => {
    vi.mocked(awsScanApi.request).mockResolvedValueOnce(scan);
    const [error] = await receiptScanningService.completeTransactionScan("user-1", draft);
    expect(error?.reason).toBe("SCAN_NOT_READY");
    expect(transactionService.saveTransaction).not.toHaveBeenCalled();
  });

  it("rechecks deleted scans for every save path under the same lock as deletion", async () => {
    for (const save of [receiptScanningService.completeTransactionScan,
      receiptScanningService.completeTransactionReplacementScan, receiptScanningService.completeCheckoutScan]) {
      vi.mocked(awsScanApi.request).mockRejectedValueOnce(new ScanNotFoundError());
      const [error] = await save("user-1", draft);
      expect(error?.reason).toBe("SCAN_NOT_FOUND");
    }
    expect(mockReceiptScanningRepo.withScanLock).toHaveBeenCalledTimes(3);
    expect(awsScanApi.request).toHaveBeenCalledWith("user-1", "/scans/scan-1", expect.any(Object));
    expect(transactionService.saveTransaction).not.toHaveBeenCalled();
    expect(transactionService.updateTransaction).not.toHaveBeenCalled();
    expect(shoppingService.completeShopping).not.toHaveBeenCalled();
  });

  it("retries unlinking after the file is already gone", async () => {
    vi.mocked(awsScanApi.request).mockResolvedValueOnce(undefined).mockRejectedValueOnce(new ScanNotFoundError());
    vi.mocked(transactionService.unlinkReceipt)
      .mockResolvedValueOnce([{ reason: "UNLINK_RECEIPT_FAILED", message: "Retry" }, null])
      .mockResolvedValueOnce([null, null]);
    const [error] = await receiptScanningService.deleteScan("user-1", "scan-1");
    expect(error?.reason).toBe("UNLINK_RECEIPT_FAILED");
    expect(await receiptScanningService.deleteScan("user-1", "scan-1")).toEqual([null, null]);
    expect(transactionService.unlinkReceipt).toHaveBeenCalledTimes(2);
    expect(mockReceiptScanningRepo.withScanLock).toHaveBeenCalledWith("scan-1", expect.any(Function));
  });

  it("keeps links when the scan service fails", async () => {
    vi.mocked(awsScanApi.request).mockRejectedValueOnce(new Error("Offline"));
    const [error] = await receiptScanningService.deleteScan("user-1", "scan-1");
    expect(error?.reason).toBe("SCAN_DELETE_FAILED");
    expect(transactionService.unlinkReceipt).not.toHaveBeenCalled();
  });

  it("passes the reviewed scan to new, replacement and checkout transactions", async () => {
    vi.mocked(awsScanApi.request).mockResolvedValue(completed);
    const product = makeProduct();
    const transaction = makeTransaction();
    const input = {
      scanId: "scan-1", date: "2026-12-01T10:00:00", keepUncheckedItems: true,
      entries: [{ receiptItemName: "Milk", product, quantity: "1", price: "10", type: "expense" as const, tagIds: [] }],
    };
    mockProductService.getProduct.mockResolvedValue([null, product] as any);
    vi.mocked(transactionService.getTransaction).mockResolvedValue([null, { ...transaction, entries: [] }]);
    vi.mocked(transactionService.saveTransaction).mockResolvedValue([null, transaction] as any);
    vi.mocked(transactionService.updateTransaction).mockResolvedValue([null, transaction] as any);
    mockShoppingService.completeShopping.mockResolvedValue([null, transaction] as any);

    vi.mocked(receiptMappingsService.upsertMapping).mockRejectedValueOnce(new Error("Mapping failed"));
    const [saveError] = await receiptScanningService.completeTransactionScan("user-1", input);
    expect(saveError).toBeNull();
    await receiptScanningService.completeTransactionReplacementScan("user-1", { ...input, transactionId: transaction.id });
    await receiptScanningService.completeCheckoutScan("user-1", input);

    const link = expect.objectContaining({ receiptScanId: input.scanId });
    expect(transactionService.saveTransaction).toHaveBeenCalledWith(expect.objectContaining({ transaction: link }));
    expect(transactionService.updateTransaction).toHaveBeenCalledWith("user-1", transaction.id, expect.objectContaining({ transaction: link }));
    expect(mockShoppingService.completeShopping).toHaveBeenCalledWith("user-1", link);
  });
});
