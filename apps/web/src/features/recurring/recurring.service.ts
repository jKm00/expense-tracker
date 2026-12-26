import { ok } from "@/utils/result";
import { err } from "../logger/logger.result";
import { env } from "@/config/env";
import { getLogger } from "../logger/logger.context";
import { recurringRepo } from "./recurring.repo";
import type { DbClient } from "@/lib/db";
import { NewRecurring, UpdateRecurring } from "./recurring.models";
import { productService } from "../products/products.service";
import { transactionService } from "../transactions/transactions.service";
import { storeService } from "../stores/stores.service";

async function getRecurrings(userId: string) {
  const logger = getLogger();
  logger.addAttrs({ recurringAction: "getRecurrings" });

  try {
    const items = await recurringRepo.getAll(userId);
    logger.addAttrs({ recurringCount: items.length });
    return ok(items);
  } catch (error) {
    return err({
      reason: "RECURRING_DB_ERROR",
      message: "Failed to fetch recurring transactions",
    });
  }
}

async function getRecurring(userId: string, recurringId: string) {
  getLogger().addAttrs({ recurringAction: "getRecurring", recurringId });

  try {
    const item = await recurringRepo.getOne(recurringId);
    if (!item) {
      return err({
        reason: "RECURRING_NOT_FOUND",
        message: `Recurring transaction with id ${recurringId} not found`,
      });
    }

    if (item.deletedAt) {
      return err({
        reason: "RECURRING_NOT_FOUND",
        message: `Recurring transaction with id ${recurringId} not found`,
      });
    }

    if (!item.products || item.products.userId !== userId) {
      return err({
        reason: "RECURRING_UNAUTHORIZED",
        message: `User ${userId} does not have access to recurring transaction ${recurringId}`,
      });
    }

    return ok(item);
  } catch (error) {
    return err({
      reason: "RECURRING_DB_ERROR",
      message: `Failed to fetch recurring transaction (${recurringId})`,
    });
  }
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

/** Empty means "use the product name"; otherwise the merged name when it's a store alias. */
async function resolveStore(userId: string, store: string | null | undefined) {
  const trimmed = store?.trim();
  if (!trimmed) return null;
  return await storeService.resolveStoreName(userId, trimmed);
}

async function createRecurring(
  userId: string,
  data: Omit<NewRecurring, "isActive" | "productId"> & {
    isActive: boolean;
    product: { id: string | null; name: string };
  },
) {
  const logger = getLogger();
  logger.addAttrs({
    recurringAction: "createRecurring",
    recurringInterval: data.interval,
    recurringType: data.type,
    recurringIsActive: data.isActive,
    productId: data.product.id,
  });

  const [productError, product] = await resolveProduct(userId, data.product);
  if (productError) {
    return err(productError);
  }

  const store = await resolveStore(userId, data.store);

  try {
    const res = await recurringRepo.save({
      productId: product.id,
      store,
      price: data.price,
      interval: data.interval,
      type: data.type,
      start: data.start,
      end: data.end,
      isActive: data.isActive,
    });
    if (res.length === 0) {
      return err({
        reason: "RECURRING_NOT_RETURNED" as const,
        message: "No recurring transaction returned after saving",
      });
    }
    logger.addAttrs({ recurringId: res[0].id, productId: product.id });
    return ok(res[0]);
  } catch (error) {
    return err({
      reason: "RECURRING_DB_ERROR" as const,
      message: "Failed to save recurring transaction",
    });
  }
}

async function updateRecurring(
  userId: string,
  recurringId: string,
  data: Omit<UpdateRecurring, "productId"> & {
    product?: { id: string | null; name: string };
  },
) {
  const logger = getLogger();
  logger.addAttrs({
    recurringAction: "updateRecurring",
    recurringId,
    recurringUpdateFields: Object.keys(data),
    productId: data.product?.id,
  });

  const [foundError] = await getRecurring(userId, recurringId);
  if (foundError) {
    return err(foundError);
  }

  let resolvedProductId: string | undefined;
  if (data.product) {
    const [productError, product] = await resolveProduct(userId, data.product);
    if (productError) {
      return err(productError);
    }
    resolvedProductId = product.id;
  }

  const { product: _, store, ...rest } = data;
  const updateData: UpdateRecurring = {
    ...rest,
    ...(resolvedProductId ? { productId: resolvedProductId } : {}),
    ...(store === undefined ? {} : { store: await resolveStore(userId, store) }),
  };

  try {
    const res = await recurringRepo.update(recurringId, updateData);
    if (res.length === 0) {
      return err({
        reason: "RECURRING_UPDATE_FAILED" as const,
        message: "Failed to update recurring transaction. No row returned",
      });
    }
    return ok(res[0]);
  } catch (error) {
    return err({
      reason: "RECURRING_DB_ERROR" as const,
      message: `Failed to update recurring transaction (${recurringId})`,
    });
  }
}

async function deleteRecurring(userId: string, recurringId: string) {
  getLogger().addAttrs({ recurringAction: "deleteRecurring", recurringId });

  const [foundError] = await getRecurring(userId, recurringId);
  if (foundError) {
    return err(foundError);
  }

  try {
    const res = await recurringRepo.softDelete(recurringId);
    if (res.length === 0) {
      return err({
        reason: "RECURRING_DELETE_FAILED",
        message: "Failed to delete recurring transaction. No row returned",
      });
    }
    return ok(res[0]);
  } catch (error) {
    return err({
      reason: "RECURRING_DB_ERROR",
      message: `Failed to delete recurring transaction (${recurringId})`,
    });
  }
}

function toNoonUTC(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 12, 0, 0, 0),
  );
}

function shouldFireOnDate(
  interval: "weekly" | "monthly" | "yearly",
  start: Date,
  today: Date,
): boolean {
  switch (interval) {
    case "weekly":
      return today.getUTCDay() === start.getUTCDay();

    case "monthly": {
      const startDay = start.getUTCDate();
      const todayDay = today.getUTCDate();
      const lastDayOfMonth = new Date(
        Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 0),
      ).getUTCDate();

      if (startDay > lastDayOfMonth) {
        return todayDay === lastDayOfMonth;
      }

      return todayDay === startDay;
    }

    case "yearly":
      return (
        today.getUTCMonth() === start.getUTCMonth() &&
        today.getUTCDate() === start.getUTCDate()
      );
  }
}

async function processRecurringJob(jobToken: string) {
  const logger = getLogger();
  logger.addAttrs({ recurringAction: "processRecurringJob" });

  if (!env.RECURRING_JOB_TOKEN || jobToken !== env.RECURRING_JOB_TOKEN) {
    return err({
      reason: "JOB_UNAUTHORIZED" as const,
      message: "Unauthorized",
    });
  }

  try {
    const todayStart = toNoonUTC(new Date());
    // Dated noon on the scheduled day, the same day for every user
    const transactionDate = todayStart.toISOString().slice(0, 19);
    const activeRecurring = await recurringRepo.getActiveRecurringForDate(todayStart);
    logger.addAttrs({ recurringActiveCount: activeRecurring.length });

    let created = 0;
    let skipped = 0;

    for (const row of activeRecurring) {
      const rec = row.recurring;

      if (!shouldFireOnDate(rec.interval, rec.start, todayStart)) {
        skipped++;
        continue;
      }

      const hasTransaction = await recurringRepo.hasTransactionForDate({
        userId: row.userId,
        recurringId: rec.id,
        productId: rec.productId,
        date: transactionDate,
      });

      if (hasTransaction) {
        skipped++;
        continue;
      }

      const [saveError] = await transactionService.saveTransaction({
        transaction: {
          userId: row.userId,
          source: "recurring",
          recurringId: rec.id,
          store: rec.store || row.productName,
          description: rec.interval,
          date: transactionDate,
        },
        entries: [
          {
            product: {
              id: rec.productId,
              name: row.productName,
            },
            quantity: "1",
            price: String(Math.abs(Number(rec.price))),
            type: rec.type,
            tagIds: [],
          },
        ],
      });

      if (saveError) {
        return err({
          reason: "RECURRING_JOB_SAVE_FAILED" as const,
          message: `Failed to save recurring transaction for product ${row.productName}`,
        });
      }

      created++;
    }

    logger.addAttrs({ recurringCreatedCount: created, recurringSkippedCount: skipped });

    return ok({
      created,
      skipped,
      date: todayStart.toISOString().split("T")[0],
    });
  } catch (error) {
    return err({
      reason: "RECURRING_DB_ERROR" as const,
      message: "Failed to process recurring transactions",
    });
  }
}

/** Moves every reference from one product to another. Runs in the caller's transaction and throws on failure. */
async function reassignProduct(
  fromProductId: string,
  toProductId: string,
  client: DbClient,
) {
  return await recurringRepo.reassignProduct(fromProductId, toProductId, client);
}

/** Renames stores on every recurring item. Runs in the caller's transaction and throws on failure. */
async function renameStores(
  userId: string,
  storeNames: string[],
  newName: string,
  client: DbClient,
) {
  return await recurringRepo.renameStores(userId, storeNames, newName, client);
}

/** How many of this feature's records use the product. */
async function countProductUses(productId: string) {
  return await recurringRepo.countProductUses(productId);
}

/** Store names used on the user's recurring items. Throws on failure. */
async function getStoreNames(userId: string) {
  return await recurringRepo.getStoreNames(userId);
}

export const recurringService = {
  getStoreNames,
  countProductUses,
  renameStores,
  reassignProduct,
  getRecurrings,
  getRecurring,
  createRecurring,
  updateRecurring,
  deleteRecurring,
  processRecurringJob,
};
