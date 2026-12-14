import { ok } from "@/utils/result";
import { err } from "../logger/logger.result";
import { getLogger } from "../logger/logger.context";
import { productService } from "../products/products.service";
import { transactionService } from "../transactions/transactions.service";
import { shortcutRepo } from "./shortcuts.repo";
import { storeService } from "../stores/stores.service";
import type { DbClient } from "@/lib/db";
import { CreateShortcutDTO } from "./shortcuts.dtos";

type ShortcutInput = Omit<CreateShortcutDTO, "price" | "store"> & {
  price?: string | null;
  store?: string;
};

async function getShortcuts(userId: string) {
  getLogger().addAttrs({ shortcutAction: "getShortcuts" });

  try {
    const items = await shortcutRepo.getAll(userId);
    getLogger().addAttrs({ shortcutCount: items.length });
    return ok(items);
  } catch {
    return err({
      reason: "SHORTCUT_DB_ERROR" as const,
      message: "Failed to fetch shortcuts",
    });
  }
}

async function getShortcut(userId: string, shortcutId: string) {
  getLogger().addAttrs({ shortcutAction: "getShortcut", shortcutId });

  try {
    const item = await shortcutRepo.getOne(userId, shortcutId);
    if (!item || item.deletedAt) {
      return err({
        reason: "SHORTCUT_NOT_FOUND" as const,
        message: `Shortcut with id ${shortcutId} not found`,
      });
    }

    return ok(item);
  } catch {
    return err({
      reason: "SHORTCUT_DB_ERROR" as const,
      message: `Failed to fetch shortcut (${shortcutId})`,
    });
  }
}

async function toRow(userId: string, data: ShortcutInput) {
  return {
    name: data.name,
    store: (await storeService.resolveStoreName(userId, data.store)) || null,
    type: data.type,
    price: data.price ?? null,
  };
}

async function createShortcut(userId: string, data: ShortcutInput) {
  getLogger().addAttrs({
    shortcutAction: "createShortcut",
    shortcutType: data.type,
    shortcutProductCount: data.productIds.length,
    shortcutAsksPrice: data.price == null,
  });

  const productIds = [...new Set(data.productIds)];
  const [productError] = await productService.assertProductsOwned(
    userId,
    productIds,
  );
  if (productError) {
    return err(productError);
  }

  try {
    const saved = await shortcutRepo.save(
      { userId, ...(await toRow(userId, data)) },
      productIds,
    );
    getLogger().addAttrs({ shortcutId: saved.id });
    return ok(saved);
  } catch {
    return err({
      reason: "SHORTCUT_DB_ERROR" as const,
      message: "Failed to save shortcut",
    });
  }
}

async function updateShortcut(
  userId: string,
  shortcutId: string,
  data: ShortcutInput,
) {
  getLogger().addAttrs({ shortcutAction: "updateShortcut", shortcutId });

  const [foundError] = await getShortcut(userId, shortcutId);
  if (foundError) {
    return err(foundError);
  }

  const productIds = [...new Set(data.productIds)];
  const [productError] = await productService.assertProductsOwned(
    userId,
    productIds,
  );
  if (productError) {
    return err(productError);
  }

  try {
    const updated = await shortcutRepo.update(
      userId,
      shortcutId,
      await toRow(userId, data),
      productIds,
    );
    return ok(updated);
  } catch {
    return err({
      reason: "SHORTCUT_DB_ERROR" as const,
      message: `Failed to update shortcut (${shortcutId})`,
    });
  }
}

async function deleteShortcut(userId: string, shortcutId: string) {
  getLogger().addAttrs({ shortcutAction: "deleteShortcut", shortcutId });

  const [foundError] = await getShortcut(userId, shortcutId);
  if (foundError) {
    return err(foundError);
  }

  try {
    const [deleted] = await shortcutRepo.softDelete(userId, shortcutId);
    return ok(deleted);
  } catch {
    return err({
      reason: "SHORTCUT_DB_ERROR" as const,
      message: `Failed to delete shortcut (${shortcutId})`,
    });
  }
}

async function reorderShortcuts(userId: string, shortcutIds: string[]) {
  getLogger().addAttrs({
    shortcutAction: "reorderShortcuts",
    shortcutCount: shortcutIds.length,
  });

  const [shortcutsError, owned] = await getShortcuts(userId);
  if (shortcutsError) {
    return err(shortcutsError);
  }

  const ownedIds = new Set(owned.map((s) => s.id));
  const uniqueIds = [...new Set(shortcutIds)];
  if (uniqueIds.some((id) => !ownedIds.has(id))) {
    return err({
      reason: "SHORTCUT_NOT_FOUND" as const,
      message: "One or more shortcuts could not be found",
    });
  }

  try {
    await shortcutRepo.reorder(userId, uniqueIds);
    return ok(uniqueIds);
  } catch {
    return err({
      reason: "SHORTCUT_DB_ERROR" as const,
      message: "Failed to reorder shortcuts",
    });
  }
}

/**
 * Replaces a transaction's items with a shortcut's product. An integration
 * import already has the right store, date and amount, so only the items
 * change and the amount is kept. Other transactions take the shortcut's store
 * (when it has one) and its price, or the given price when it has none.
 */
async function applyShortcut(
  userId: string,
  {
    shortcutId,
    transactionId,
    productId,
    price,
  }: {
    shortcutId: string;
    transactionId: string;
    productId: string;
    price?: string;
  },
) {
  getLogger().addAttrs({
    shortcutAction: "applyShortcut",
    shortcutId,
    transactionId,
  });

  const [shortcutError, shortcut] = await getShortcut(userId, shortcutId);
  if (shortcutError) {
    return err(shortcutError);
  }

  const product = shortcut.products.find((p) => p.id === productId);
  if (!product) {
    return err({
      reason: "SHORTCUT_PRODUCT_NOT_FOUND" as const,
      message: `Product ${productId} is not part of shortcut ${shortcutId}`,
    });
  }

  const [transactionError, transaction] =
    await transactionService.getTransaction(userId, transactionId);
  if (transactionError) {
    return err(transactionError);
  }

  const fromIntegration = transaction.source === "integration";
  getLogger().addAttrs({ shortcutAppliedToIntegration: fromIntegration });

  const entryPrice = fromIntegration
    ? Math.abs(Number(transaction.totalPrice)).toFixed(2)
    : (shortcut.price ?? price);
  if (!entryPrice || !(Number(entryPrice) > 0)) {
    return err({
      reason: "SHORTCUT_PRICE_REQUIRED" as const,
      message: "A price is required to apply this shortcut",
    });
  }

  const [updateError, updated] = await transactionService.updateTransaction(
    userId,
    transactionId,
    {
      transaction: fromIntegration
        ? {}
        : { store: shortcut.store ?? transaction.store },
      entries: [
        {
          product: { id: product.id, name: product.name },
          quantity: "1",
          price: entryPrice,
          type: shortcut.type,
          tagIds: [],
        },
      ],
    },
  );
  if (updateError) {
    return err(updateError);
  }

  return ok(updated);
}

/** Moves every reference from one product to another. Runs in the caller's transaction and throws on failure. */
async function reassignProduct(
  fromProductId: string,
  toProductId: string,
  client: DbClient,
) {
  return await shortcutRepo.reassignProduct(fromProductId, toProductId, client);
}

/** Renames stores on every shortcut. Runs in the caller's transaction and throws on failure. */
async function renameStores(
  userId: string,
  storeNames: string[],
  newName: string,
  client: DbClient,
) {
  return await shortcutRepo.renameStores(userId, storeNames, newName, client);
}

/** How many of this feature's records use the product. */
async function countProductUses(productId: string) {
  return await shortcutRepo.countProductUses(productId);
}

/** Store names used on the user's shortcuts. Throws on failure. */
async function getStoreNames(userId: string) {
  return await shortcutRepo.getStoreNames(userId);
}

export const shortcutService = {
  getStoreNames,
  countProductUses,
  renameStores,
  reassignProduct,
  applyShortcut,
  reorderShortcuts,
  getShortcuts,
  getShortcut,
  createShortcut,
  updateShortcut,
  deleteShortcut,
};
