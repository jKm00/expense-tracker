import { ok } from "@/utils/result";
import { err } from "../logger/logger.result";
import { getLogger } from "../logger/logger.context";
import { transactionRepo } from "./transactions.repo";
import { withTransaction, type DbClient } from "@/lib/db";
import dayjs from "dayjs";
import { toLocalDateTime, type LocalDateTime } from "@/utils/local-date-time";
import { GetTransactionsDTO, NewEntryDTO, UpdateEntryDTO } from "./transactions.dtos";
import { NewTransaction, Transaction, TransactionKpis } from "./transactions.models";
import { productService } from "../products/products.service";
import { tagsService } from "../tags/tags.service";
import { storeService } from "../stores/stores.service";

/** The first day of the given month, or of the current one without it. */
function getMonthStart(year: number | undefined, month: number | undefined, now: Date) {
  return year === undefined || month === undefined
    ? dayjs(now).startOf("month")
    : dayjs(new Date(year, month, 1));
}

async function getTransactions(
  userId: string,
  year?: number,
  month?: number,
  now: Date = new Date(),
) {
  const logger = getLogger();
  logger.addAttrs({ transactionAction: "getTransactions", year, month });

  try {
    const start = getMonthStart(year, month, now);
    const transactions = await transactionRepo.getAll(
      userId,
      toLocalDateTime(start),
      toLocalDateTime(start.add(1, "month")),
    );
    logger.addAttrs({ transactionCount: transactions.length });
    return ok(transactions);
  } catch (error) {
    return err({
      reason: "TRANSACTION_DB_ERROR",
      message: `Failed to fetch transactions for user ${userId}`,
    });
  }
}

async function getTransactionsForYear(userId: string, year: number) {
  const logger = getLogger();
  logger.addAttrs({ transactionAction: "getTransactionsForYear", year });

  try {
    const start = dayjs(new Date(year, 0, 1));
    const transactions = await transactionRepo.getAll(
      userId,
      toLocalDateTime(start),
      toLocalDateTime(start.add(1, "year")),
    );
    logger.addAttrs({ transactionCount: transactions.length });
    return ok(transactions);
  } catch (error) {
    return err({
      reason: "TRANSACTION_DB_ERROR",
      message: `Failed to fetch transactions for user ${userId} in ${year}`,
    });
  }
}

/** Transactions dated from `start` up to, but not including, `end`. */
async function getTransactionsBetween(
  userId: string,
  start: LocalDateTime,
  end: LocalDateTime,
) {
  const logger = getLogger();
  logger.addAttrs({ transactionAction: "getTransactionsBetween" });

  try {
    const transactions = await transactionRepo.getAll(userId, start, end);
    logger.addAttrs({ transactionCount: transactions.length });
    return ok(transactions);
  } catch (error) {
    return err({
      reason: "TRANSACTION_DB_ERROR",
      message: `Failed to fetch transactions for user ${userId} between ${start} and ${end}`,
    });
  }
}

async function getTransactionsNeedingReview(userId: string) {
  const logger = getLogger();
  logger.addAttrs({ transactionAction: "getTransactionsNeedingReview" });

  try {
    const transactions = await transactionRepo.getNeedingReview(userId);
    logger.addAttrs({ transactionCount: transactions.length });
    return ok(transactions);
  } catch (error) {
    return err({
      reason: "TRANSACTION_DB_ERROR",
      message: `Failed to fetch transactions needing review for user ${userId}`,
    });
  }
}

async function getTransactionKpis(
  userId: string,
  input: GetTransactionsDTO,
  now: Date = new Date(),
) {
  const logger = getLogger();
  logger.addAttrs({
    transactionAction: "getTransactionKpis",
    year: input.year,
    month: input.month,
  });

  try {
    const start = getMonthStart(input.year, input.month, now);
    const { transactionCount, totalEntries } = await transactionRepo.getKpis(
      userId,
      toLocalDateTime(start),
      toLocalDateTime(start.add(1, "month")),
    );
    const daysInMonth = start.daysInMonth();
    logger.addAttrs({ transactionCount, transactionEntryCount: totalEntries });

    return ok<TransactionKpis>({
      count: transactionCount,
      averagePerDay: Math.round((transactionCount / daysInMonth) * 100) / 100,
      averageItemsPerTransaction:
        transactionCount === 0
          ? 0
          : Math.round((totalEntries / transactionCount) * 100) / 100,
    });
  } catch (error) {
    return err({
      reason: "TRANSACTION_DB_ERROR",
      message: `Failed to fetch transaction kpis for user ${userId}`,
    });
  }
}

async function getTransaction(userId: string, transactionId: string, client?: DbClient) {
  getLogger().addAttrs({ transactionAction: "getTransaction", transactionId });

  try {
    const transaction = await transactionRepo.getOne(transactionId, client);
    if (!transaction) {
      return err({
        reason: "TRANSACTION_NOT_FOUND",
        message: `Transaction with id ${transactionId} not found`,
      });
    }

    if (transaction.userId !== userId) {
      return err({
        reason: "TRANSACTION_UNAUTHORIZED",
        message: `User with id ${userId} does not have access to transaction with id ${transactionId}`,
      });
    }

    return ok({
      ...transaction,
      entries: transaction.entries.map((entry) => ({
        ...entry,
        product: entry.products,
      })),
    });
  } catch (error) {
    return err({
      reason: "UNEXPECTED_DB_ERROR",
      message: `Failed to fetch transaction (${transactionId}) for user ${userId}`,
    });
  }
}

async function saveTransaction({
  transaction,
  entries,
}: {
  transaction: Omit<NewTransaction, "totalPrice">;
  entries: NewEntryDTO[];
}) {
  const logger = getLogger();
  logger.addAttrs({
    transactionAction: "saveTransaction",
    transactionSource: transaction.source,
    transactionEntryCount: entries.length,
    transactionStorePresent: Boolean(transaction.store),
  });

  const totalPrice = calculateTotalPrice(entries);
  const store = await storeService.resolveStoreName(
    transaction.userId,
    transaction.store,
  );

  let savedTransactions: Transaction[];
  try {
    savedTransactions = await transactionRepo.save({
      ...transaction,
      store,
      totalPrice: String(totalPrice),
    });
  } catch (error) {
    return err({
      reason: "SAVE_TRANSACTION_ERROR",
      message: "Failed to save transaction to DB",
    });
  }

  if (savedTransactions.length === 0) {
    return err({
      reason: "SAVE_TRANSACTION_NO_RETURNING",
      message: "Nothing was returned after saving transaction",
    });
  }

  const savedTransaction = savedTransactions[0];
  logger.addAttrs({
    transactionId: savedTransaction.id,
    transactionTotalPrice: totalPrice,
  });
  for (const entry of entries) {
    const [prepareError, prepared] = await prepareEntry(transaction.userId, { ...entry, id: undefined });
    if (prepareError) return err(prepareError);
    const [saveEntryError] = await writeEntry(savedTransaction.id, prepared);
    if (saveEntryError) {
      return err(saveEntryError);
    }
  }

  return ok(savedTransaction);
}

async function prepareEntry(userId: string, entry: UpdateEntryDTO) {
  const [productError, product] = await resolveProduct(userId, entry.product);
  if (productError) {
    return err(productError);
  }

  const tagIds = normalizeTagIds(entry.tagIds);
  const [tagValidationError] = await assertTagOwnership(userId, tagIds);
  if (tagValidationError) {
    return err(tagValidationError);
  }

  return ok({
    id: entry.id,
    tagIds,
    values: {
      productId: product.id,
      price: entry.price,
      quantity: Number(entry.quantity),
      type: entry.type,
    },
  });
}

type PreparedEntry = NonNullable<Awaited<ReturnType<typeof prepareEntry>>[1]>;

async function writeEntry(transactionId: string, entry: PreparedEntry, client?: DbClient) {
  const [savedEntry] = entry.id
    ? await transactionRepo.updateEntry(entry.id, entry.values, client)
    : await transactionRepo.saveEntry({ transactionId, ...entry.values }, client);
  if (!savedEntry) {
    return err({
      reason: entry.id ? "UPDATE_ENTRY_NO_RETURNING" : "SAVE_ENTRY_NO_RETURNING",
      message: "Nothing was returned after saving the entry",
    });
  }

  const [syncError] = await replaceEntryTags(savedEntry.id, entry.tagIds, client);
  if (syncError) return err(syncError);
  return ok(savedEntry);
}

async function deleteTransaction(userId: string, transactionId: string) {
  getLogger().addAttrs({ transactionAction: "deleteTransaction", transactionId });

  const [foundError] = await getTransaction(userId, transactionId);
  if (foundError) {
    return err(foundError);
  }

  try {
    const removed = await transactionRepo.remove(transactionId);
    if (removed.length === 0) {
      return err({
        reason: "TRANSACTION_NOT_RETURNED",
        message: `No transaction returned after deleting`,
      });
    }
    return ok(removed);
  } catch (error) {
    return err({
      reason: "TRANSACTION_DB_ERROR",
      message: `Failed to remove transaction ${transactionId} from DB`,
    });
  }
}

async function updateTransaction(
  userId: string,
  transactionId: string,
  {
    transaction,
    entries,
  }: {
    transaction: Partial<Omit<NewTransaction, "totalPrice">>;
    entries: UpdateEntryDTO[];
  },
) {
  const logger = getLogger();
  logger.addAttrs({
    transactionAction: "updateTransaction",
    transactionId,
    transactionEntryCount: entries.length,
    transactionUpdateFields: Object.keys(transaction),
  });

  // Verify ownership
  const [foundError, existingTransaction] = await getTransaction(
    userId,
    transactionId,
  );
  if (foundError) {
    return err(foundError);
  }

  // Validate that all provided entry IDs belong to this transaction
  const existingEntryIds = new Set(
    existingTransaction.entries.map((e) => e.id),
  );
  const invalidEntryIds = entries
    .filter((e) => e.id)
    .filter((e) => !existingEntryIds.has(e.id!));

  if (invalidEntryIds.length > 0) {
    return err({
      reason: "INVALID_ENTRY_IDS",
      message: `Entry IDs do not belong to this transaction: ${invalidEntryIds.map((e) => e.id).join(", ")}`,
    });
  }

  const totalPrice = calculateTotalPrice(entries);
  const entryChanges = hasEntryChanges(existingTransaction.entries, entries);
  // Changing the items counts as reviewing it, unless the caller sets the
  // flag itself (restoring a previous version)
  const nextNeedsReview =
    transaction.needsReview ??
    (existingTransaction.needsReview && entryChanges
      ? false
      : existingTransaction.needsReview);

  const store =
    transaction.store === undefined
      ? undefined
      : await storeService.resolveStoreName(userId, transaction.store);

  // Resolve products and validate tags before taking a connection for the write.
  const prepared: PreparedEntry[] = [];
  for (const entry of entries) {
    const [prepareError, resolved] = await prepareEntry(userId, entry);
    if (prepareError) return err(prepareError);
    prepared.push(resolved);
  }

  try {
    return await withTransaction(async (client) => {
      // Update transaction
      const updated = await transactionRepo.update(transactionId, {
        ...transaction,
        ...(store === undefined ? {} : { store }),
        needsReview: nextNeedsReview,
        totalPrice: String(totalPrice),
      }, client);

      if (updated.length === 0) {
        throw new UpdateFailure({
          reason: "UPDATE_TRANSACTION_NO_RETURNING",
          message: "Nothing was returned after updating transaction",
        });
      }

      // Determine which entries to delete
      const updatedEntryIds = new Set(entries.map((entry) => entry.id));
      const entriesToDelete = [...existingEntryIds].filter((id) => !updatedEntryIds.has(id));
      logger.addAttrs({
        transactionEntriesToDeleteCount: entriesToDelete.length,
        transactionHasEntryChanges: entryChanges,
      });

      // Delete removed entries
      for (const entryId of entriesToDelete) {
        try {
          await transactionRepo.removeEntry(entryId, client);
        } catch {
          throw new UpdateFailure({
            reason: "REMOVE_ENTRY_ERROR",
            message: `Failed to remove entry ${entryId} from transaction ${transactionId}`,
          });
        }
      }

      // Update or create entries
      for (const entry of prepared) {
        const [writeError] = await writeEntry(transactionId, entry, client);
        if (writeError) throw new UpdateFailure(writeError);
      }

      // Re-fetch to return the fully updated transaction
      const [refetchError, result] = await getTransaction(userId, transactionId, client);
      if (refetchError) throw new UpdateFailure(refetchError);
      return ok(result);
    });
  } catch (error) {
    if (error instanceof UpdateFailure) return err(error.detail);
    return err({
      reason: "UPDATE_TRANSACTION_ERROR",
      message: "Failed to update transaction in DB",
    });
  }
}

// Drizzle only rolls back if the transaction callback throws.
class UpdateFailure extends Error {
  constructor(readonly detail: { reason: string; message: string }) {
    super(detail.message);
  }
}

// --- Shared helpers ---

async function assertTagOwnership(userId: string, tagIds: string[]) {
  for (const tagId of tagIds) {
    const [tagError] = await tagsService.getTag(userId, tagId);
    if (tagError) {
      return err(tagError);
    }
  }

  return ok(true);
}

async function replaceEntryTags(entryId: string, tagIds: string[], client?: DbClient) {
  try {
    await transactionRepo.removeAllEntryTagLinks(entryId, client);

    for (const tagId of tagIds) {
      await transactionRepo.saveEntryTagLink(entryId, tagId, client);
    }
  } catch (error) {
    return err({
      reason: "SAVE_ENTRY_TAG_ERROR",
      message: `Failed to save tags for entry ${entryId}`,
    });
  }

  return ok(true);
}

function normalizeTagIds(tagIds?: string[]) {
  return Array.from(new Set(tagIds ?? []));
}

function calculateTotalPrice(entries: NewEntryDTO[]): number {
  return entries.reduce((acc, curr) => {
    if (curr.type === "expense") {
      return acc - Number(curr.price) * Number(curr.quantity);
    } else {
      return acc + Number(curr.price) * Number(curr.quantity);
    }
  }, 0);
}

function hasEntryChanges(
  existingEntries: Array<{
    id: string;
    productId: string;
    quantity: number;
    price: string;
    type: "income" | "expense";
    tags: Array<{ id: string }>;
  }>,
  incomingEntries: UpdateEntryDTO[],
) {
  if (existingEntries.length !== incomingEntries.length) {
    return true;
  }

  const existingById = new Map(existingEntries.map((entry) => [entry.id, entry]));
  for (const incoming of incomingEntries) {
    if (!incoming.id) {
      return true;
    }

    const existing = existingById.get(incoming.id);
    if (!existing) {
      return true;
    }

    const incomingProductId = incoming.product.id;
    if (!incomingProductId || incomingProductId !== existing.productId) {
      return true;
    }

    if (Number(incoming.quantity) !== existing.quantity) {
      return true;
    }

    if (Number(incoming.price) !== Number(existing.price)) {
      return true;
    }

    if (incoming.type !== existing.type) {
      return true;
    }

    const existingTagIds = normalizeTagIds(existing.tags.map((tag) => tag.id)).sort();
    const incomingTagIds = normalizeTagIds(incoming.tagIds).sort();
    if (existingTagIds.length !== incomingTagIds.length) {
      return true;
    }

    for (let i = 0; i < existingTagIds.length; i++) {
      if (existingTagIds[i] !== incomingTagIds[i]) {
        return true;
      }
    }
  }

  return false;
}

async function resolveProduct(
  userId: string,
  product: { id: string | null; name: string },
) {
  if (!product.id) {
    return await productService.addProduct({
      userId,
      name: product.name,
    });
  }
  return await productService.getProduct(userId, product.id);
}

/** Moves every reference from one product to another. Runs in the caller's transaction and throws on failure. */
async function reassignProduct(
  fromProductId: string,
  toProductId: string,
  client: DbClient,
) {
  return await transactionRepo.reassignProduct(fromProductId, toProductId, client);
}

/** Every store name used on the user's transactions, with visit counts. */
async function getStores(userId: string) {
  try {
    const rows = await transactionRepo.getStores(userId);
    return ok(
      rows.map((row) => ({
        name: row.name,
        visitCount: Number(row.visitCount),
        lastVisitedAt: row.lastVisitedAt,
      })),
    );
  } catch (error) {
    return err({
      reason: "TRANSACTION_DB_ERROR" as const,
      message: `Failed to fetch stores for user ${userId}`,
    });
  }
}

/** Renames stores on every transaction. Runs in the caller's transaction and throws on failure. */
async function renameStores(
  userId: string,
  storeNames: string[],
  newName: string,
  client: DbClient,
) {
  return await transactionRepo.renameStores(userId, storeNames, newName, client);
}

/** How many of this feature's records use the product. */
async function countProductUses(productId: string) {
  return await transactionRepo.countProductUses(productId);
}

async function getByReceipt(userId: string, scanId: string) {
  try {
    return ok(await transactionRepo.getByReceipt(userId, scanId));
  } catch {
    return err({
      reason: "RECEIPT_TRANSACTIONS_LOAD_FAILED" as const,
      message: "Could not load linked transactions.",
    });
  }
}

async function unlinkReceipt(userId: string, scanId: string) {
  try {
    await transactionRepo.unlinkReceipt(userId, scanId);
    return ok(null);
  } catch {
    return err({ reason: "UNLINK_RECEIPT_FAILED" as const, message: "Scan deleted, but the transaction link could not be removed." });
  }
}

export const transactionService = {
  getByReceipt,
  unlinkReceipt,
  countProductUses,
  getStores,
  renameStores,
  reassignProduct,
  getTransactions,
  getTransactionsForYear,
  getTransactionsBetween,
  getTransactionsNeedingReview,
  getTransactionKpis,
  getTransaction,
  saveTransaction,
  deleteTransaction,
  updateTransaction,
};
