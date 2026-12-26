import {
  readLocalDateTime,
  toLocalDateTime,
  type LocalDateTime,
} from "@/utils/local-date-time";
import { awsScanApi, ScanNotFoundError } from "./aws-scan-api";
import type { AwsScan } from "./receipt-scanning.models";
import { getLogger } from "../logger/logger.context";
import { ok } from "@/utils/result";
import { err } from "../logger/logger.result";
import { productService } from "../products/products.service";
import { shoppingService } from "../shopping/shopping.service";
import { transactionService } from "../transactions/transactions.service";
import {
  CompleteReceiptCheckoutScanDTO,
  CompleteReceiptTransactionReplacementScanDTO,
  CompleteReceiptTransactionScanDTO,
  extractedReceiptSchema,
} from "./receipt-scanning.dtos";
import { matchReceiptToProducts } from "./receipt-matching";
import { normalizeReceiptName } from "./receipt-normalization";
import { receiptScanningRepo } from "./receipt-scanning.repo";
import { receiptMappingsService } from "./receipt-mappings.service";

/** The date printed on the receipt, or undefined when there's no readable one. */
function parseExtractedDate(value?: string): LocalDateTime | undefined {
  if (!value) return undefined;

  // Receipts print day-first (13.12.2026, 05/12/26). `new Date` would read
  // those month-first, so 05.12.26 became 12 May and the transaction landed
  // in the wrong month of the list.
  const dayFirst = value
    .trim()
    .match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})(?:[ T,]+(\d{1,2})[:.](\d{2}))?/);
  if (dayFirst) {
    const [, day, month, year, hours = "0", minutes = "0"] = dayFirst;
    const fullYear = year.length === 2 ? `20${year}` : year;
    const pad = (part: string) => part.padStart(2, "0");
    return (
      readLocalDateTime(
        `${fullYear}-${pad(month)}-${pad(day)}T${pad(hours)}:${pad(minutes)}`,
      ) ?? undefined
    );
  }

  const isoDate = readLocalDateTime(value);
  if (isoDate) return isoDate;

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? undefined : toLocalDateTime(parsed);
}

async function getShoppingListOrThrow(userId: string) {
  const [shoppingError, shoppingList] = await shoppingService.getShoppingList(userId);
  if (shoppingError || !shoppingList) {
    throw new Error("SCAN_SHOPPING_LIST_LOAD_FAILED");
  }

  return shoppingList;
}

async function matchExtractedReceipt(userId: string, input: { receipt: unknown; mode?: "transaction" | "shopping-checkout" }) {
  const receipt = extractedReceiptSchema.parse(input.receipt);
  const [productsError, products] = await productService.getProducts(userId);
  if (productsError) {
    return err({
      reason: "SCAN_PRODUCTS_LOAD_FAILED" as const,
      message: "Could not load products for receipt matching.",
    });
  }

  const normalizedNames = receipt.items.map((item) => normalizeReceiptName(item.name));
  const mappings = await receiptScanningRepo.getMappingsByNames(userId, normalizedNames);
  const productsById = new Map(products.map((product) => [product.id, product]));
  const mappingsWithProducts = mappings.map((mapping) => ({
    ...mapping,
    product: productsById.get(mapping.productId) ?? null,
  }));
  const shoppingList = input.mode === "shopping-checkout" ? await getShoppingListOrThrow(userId) : null;

  return ok({
    ...matchReceiptToProducts({
      receipt,
      products,
      mappings: mappingsWithProducts,
      shoppingItems: shoppingList?.items,
    }),
    parsedDate: parseExtractedDate(receipt.date),
  });
}

async function resolveProduct(
  userId: string,
  product: { id: string | null; name: string },
) {
  if (product.id) {
    const [productError, existing] = await productService.getProduct(userId, product.id);
    if (productError || !existing) {
      throw new Error("SCAN_PRODUCT_NOT_FOUND");
    }
    return existing;
  }

  const [productError, created] = await productService.addProduct({
    userId,
    name: product.name.trim(),
  });
  if (productError || !created) {
    throw new Error("SCAN_PRODUCT_CREATE_FAILED");
  }

  return created;
}

async function resolveEntries(
  userId: string,
  scanEntries: CompleteReceiptTransactionScanDTO["entries"],
) {
  const resolved = [];

  for (const scanEntry of scanEntries) {
    const product = await resolveProduct(userId, scanEntry.product);
    resolved.push({
      ...scanEntry,
      product: {
        id: product.id,
        name: product.name,
      },
    });
  }

  return resolved;
}

async function saveMappings(
  userId: string,
  entries: Awaited<ReturnType<typeof resolveEntries>>,
) {
  for (const entry of entries) {
    try {
      await receiptMappingsService.upsertMapping({
        userId,
        productId: entry.product.id,
        itemName: entry.receiptItemName,
      });
    } catch {
      // The transaction already committed. A failed suggestion must not prompt a second save.
      getLogger().addAttrs({ receiptMappingFailed: true });
    }
  }
}

async function deleteScan(userId: string, scanId: string) {
  try {
    return await receiptScanningRepo.withScanLock(scanId, async () => {
      try {
        await awsScanApi.request<void>(userId, `/scans/${scanId}`, {
          method: "DELETE",
          signal: AbortSignal.timeout(15000),
        });
      } catch (error) {
        // An earlier attempt may have deleted the file but failed to unlink it.
        if (!(error instanceof ScanNotFoundError)) throw error;
      }
      return transactionService.unlinkReceipt(userId, scanId);
    });
  } catch {
    return err({ reason: "SCAN_DELETE_FAILED" as const, message: "Could not delete scan. Please try again." });
  }
}

function withCompletedScan<Input extends { scanId: string }, Output>(
  save: (userId: string, data: Input) => Promise<Output>,
) {
  return async (userId: string, data: Input) => {
    try {
      return await receiptScanningRepo.withScanLock(data.scanId, async () => {
        const scan = await awsScanApi.request<AwsScan>(userId, `/scans/${data.scanId}`, {
          signal: AbortSignal.timeout(15000),
        });
        if (scan.userId !== userId || scan.scanId !== data.scanId || scan.status !== "completed") {
          return err({ reason: "SCAN_NOT_READY" as const, message: "This receipt is unavailable. Choose a completed scan." });
        }
        return save(userId, data);
      });
    } catch (error) {
      if (error instanceof ScanNotFoundError) {
        return err({ reason: "SCAN_NOT_FOUND" as const, message: "This receipt was deleted. Upload it again before saving." });
      }
      return err({ reason: "SCAN_VERIFY_FAILED" as const, message: "Could not verify this receipt. Please try again." });
    }
  };
}

async function completeTransactionScan(
  userId: string,
  data: CompleteReceiptTransactionScanDTO,
) {
  try {
    const entries = await resolveEntries(userId, data.entries);
    const [transactionError, transaction] = await transactionService.saveTransaction({
      transaction: {
        userId,
        store: data.store,
        description: data.description,
        date: data.date,
        source: "scan",
        receiptScanId: data.scanId,
        needsReview: false,
      },
      entries,
    });

    if (transactionError || !transaction) {
      throw new Error("SCAN_TRANSACTION_CREATE_FAILED");
    }

    await saveMappings(userId, entries);

    return ok(transaction);
  } catch (error) {
    return err({
      reason: "SCAN_COMPLETE_FAILED" as const,
      message: "Failed to save scanned transaction. Please try again.",
    });
  }
}

async function completeTransactionReplacementScan(
  userId: string,
  data: CompleteReceiptTransactionReplacementScanDTO,
) {
  try {
    const [existingError, existingTransaction] = await transactionService.getTransaction(
      userId,
      data.transactionId,
    );
    if (existingError || !existingTransaction) {
      throw new Error("SCAN_TRANSACTION_NOT_FOUND");
    }
    if (existingTransaction.source === "recurring") {
      throw new Error("SCAN_TRANSACTION_RECURRING_NOT_ALLOWED");
    }
    if (existingTransaction.entries.some((entry) => entry.type === "income")) {
      throw new Error("SCAN_TRANSACTION_INCOME_NOT_ALLOWED");
    }

    const entries = await resolveEntries(userId, data.entries);
    const [transactionError, transaction] = await transactionService.updateTransaction(
      userId,
      data.transactionId,
      {
        transaction: {
          store: existingTransaction.store ?? data.store ?? null,
          receiptScanId: data.scanId,
          needsReview: false,
        },
        entries,
      },
    );

    if (transactionError || !transaction) {
      throw new Error("SCAN_TRANSACTION_UPDATE_FAILED");
    }

    await saveMappings(userId, entries);

    return ok(transaction);
  } catch (error) {
    return err({
      reason: "SCAN_COMPLETE_FAILED" as const,
      message: "Failed to replace transaction with scanned receipt. Please try again.",
    });
  }
}

async function completeCheckoutScan(
  userId: string,
  data: CompleteReceiptCheckoutScanDTO,
) {
  try {
    const entries = await resolveEntries(userId, data.entries);
    const shoppingItemIds = Array.from(
      new Set(data.entries.flatMap((entry) => entry.shoppingItemId ? [entry.shoppingItemId] : [])),
    );
    const checkoutEntries = entries.map(({ receiptItemName, ...entry }) => entry);
    const [transactionError, transaction] = await shoppingService.completeShopping(userId, {
      store: data.store,
      description: data.description,
      date: data.date,
      receiptScanId: data.scanId,
      transactionId: data.transactionId,
      keepUncheckedItems: data.keepUncheckedItems,
      shoppingItemIds,
      entries: checkoutEntries,
    });

    if (transactionError || !transaction) {
      throw new Error("SCAN_CHECKOUT_COMPLETE_FAILED");
    }

    await saveMappings(userId, entries);

    return ok(transaction);
  } catch (error) {
    return err({
      reason: "SCAN_COMPLETE_FAILED" as const,
      message: "Failed to complete scanned checkout. Please try again.",
    });
  }
}

export const receiptScanningService = {
  deleteScan,
  matchExtractedReceipt,
  completeTransactionScan: withCompletedScan(completeTransactionScan),
  completeTransactionReplacementScan: withCompletedScan(completeTransactionReplacementScan),
  completeCheckoutScan: withCompletedScan(completeCheckoutScan),
};
