import { ok } from "@/utils/result";
import { err } from "../logger/logger.result";
import { getLogger } from "../logger/logger.context";
import { withTransaction } from "@/lib/db";
import { normalizeName } from "@/utils/normalize-name";
import { transactionService } from "../transactions/transactions.service";
import { shortcutService } from "../shortcuts/shortcuts.service";
import { recurringService } from "../recurring/recurring.service";
import { storeRepo } from "./stores.repo";
import { Store, StoreAlias } from "./stores.models";

async function getStores(userId: string) {
  getLogger().addAttrs({ storeAction: "getStores" });

  const [storesError, stores] = await transactionService.getStores(userId);
  if (storesError) {
    return err({
      reason: "STORE_DB_ERROR" as const,
      message: storesError.message,
    });
  }

  let aliases: StoreAlias[];
  let otherNames: string[];
  try {
    const [aliasRows, shortcutNames, recurringNames] = await Promise.all([
      storeRepo.getAliases(userId),
      shortcutService.getStoreNames(userId),
      recurringService.getStoreNames(userId),
    ]);
    aliases = aliasRows;
    // Stores only used on shortcuts or recurring items, or only left as an
    // alias target, must still be listed so they can be merged and their
    // aliases removed
    otherNames = [
      ...shortcutNames,
      ...recurringNames,
      ...aliasRows.map((alias) => alias.storeName),
    ];
  } catch (error) {
    return err({
      reason: "STORE_DB_ERROR" as const,
      message: `Failed to fetch stores for user ${userId}`,
    });
  }

  const listed = new Set(stores.map((store) => store.name));
  const unvisited = [...new Set(otherNames)]
    .filter((name) => !listed.has(name))
    .sort((a, b) => a.localeCompare(b))
    .map((name) => ({ name, visitCount: 0, lastVisitedAt: null }));
  const allStores = [...stores, ...unvisited];

  const aliasesByStore = new Map<string, StoreAlias[]>();
  for (const alias of aliases) {
    aliasesByStore.set(alias.storeName, [
      ...(aliasesByStore.get(alias.storeName) ?? []),
      alias,
    ]);
  }

  getLogger().addAttrs({ storeCount: allStores.length, storeAliasCount: aliases.length });
  return ok<Store[]>(
    allStores.map((store) => ({
      ...store,
      aliases: aliasesByStore.get(store.name) ?? [],
    })),
  );
}

/**
 * Merges stores into one name: every transaction, shortcut and recurring item using one of
 * the source names gets the target name, and the source names become aliases
 * so new transactions with those spellings get the target name too.
 */
async function mergeStores(userId: string, sourceNames: string[], targetName: string) {
  const name = targetName.trim();
  const normalizedTarget = normalizeName(name);
  const sources = [...new Set(sourceNames.map((source) => source.trim()))].filter(
    (source) => source.length > 0 && source !== name,
  );
  getLogger().addAttrs({ storeAction: "mergeStores", storeMergeCount: sources.length });

  if (!normalizedTarget) {
    return err({
      reason: "STORE_NAME_REQUIRED" as const,
      message: "Store name is required",
    });
  }
  if (sources.length === 0) {
    return err({
      reason: "STORE_MERGE_NOTHING_TO_MERGE" as const,
      message: "Pick at least one other store to merge",
    });
  }

  const aliases = new Map<string, string>();
  for (const source of sources) {
    const normalized = normalizeName(source);
    if (normalized && normalized !== normalizedTarget) {
      aliases.set(normalized, source);
    }
  }

  try {
    await withTransaction(async (client) => {
      await transactionService.renameStores(userId, sources, name, client);
      await shortcutService.renameStores(userId, sources, name, client);
      await recurringService.renameStores(userId, sources, name, client);
      await storeRepo.mergeAliases(
        userId,
        [...aliases].map(([normalizedName, aliasName]) => ({
          name: aliasName,
          normalizedName,
        })),
        sources,
        name,
        normalizedTarget,
        client,
      );
    });
  } catch (error) {
    return err({
      reason: "STORE_DB_ERROR" as const,
      message: `Failed to merge stores into ${name}`,
    });
  }

  return ok({ name });
}

async function deleteStoreAlias(userId: string, aliasId: string) {
  getLogger().addAttrs({ storeAction: "deleteStoreAlias", aliasId });

  try {
    const alias = await storeRepo.getAlias(aliasId);
    if (!alias || alias.userId !== userId) {
      return err({
        reason: "STORE_ALIAS_NOT_FOUND" as const,
        message: "Alias no longer exists",
      });
    }

    await storeRepo.removeAlias(aliasId);
    return ok({ success: true as const });
  } catch (error) {
    return err({
      reason: "STORE_DB_ERROR" as const,
      message: `Failed to remove store alias ${aliasId}`,
    });
  }
}

/**
 * The store name to save: the merged name when the given spelling is an
 * alias, otherwise the name as given. A failed lookup keeps the given name,
 * since saving the transaction matters more than the alias.
 */
async function resolveStoreName<T extends string | null | undefined>(
  userId: string,
  store: T,
): Promise<T | string> {
  const normalized = store ? normalizeName(store) : "";
  if (!normalized) {
    return store;
  }

  try {
    const alias = await storeRepo.getAliasByNormalizedName(userId, normalized);
    if (alias) {
      getLogger().addAttrs({ storeAliasResolved: true });
    }
    return alias?.storeName ?? store;
  } catch (error) {
    getLogger().addAttrs({ storeAliasLookupFailed: true });
    return store;
  }
}

export const storeService = {
  getStores,
  mergeStores,
  deleteStoreAlias,
  resolveStoreName,
};
