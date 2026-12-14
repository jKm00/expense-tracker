import { db, type DbClient } from "@/lib/db";
import { and, eq, inArray, sql } from "drizzle-orm";
import { storeAliases } from "./stores.schema";

async function getAliases(userId: string) {
  return await db
    .select()
    .from(storeAliases)
    .where(eq(storeAliases.userId, userId))
    .orderBy(storeAliases.name);
}

async function getAliasByNormalizedName(userId: string, normalizedName: string) {
  const [alias] = await db
    .select()
    .from(storeAliases)
    .where(
      and(
        eq(storeAliases.userId, userId),
        eq(storeAliases.normalizedName, normalizedName),
      ),
    )
    .limit(1);
  return alias ?? null;
}

async function getAlias(id: string) {
  const [alias] = await db
    .select()
    .from(storeAliases)
    .where(eq(storeAliases.id, id))
    .limit(1);
  return alias ?? null;
}

/**
 * Points the given spellings at a store name, and re-points aliases of the
 * merged stores too. An alias for the store name itself is dropped: the name
 * is canonical now.
 */
async function mergeAliases(
  userId: string,
  aliases: { name: string; normalizedName: string }[],
  mergedStoreNames: string[],
  storeName: string,
  normalizedStoreName: string,
  client: DbClient = db,
) {
  const now = new Date();
  if (mergedStoreNames.length > 0) {
    await client
      .update(storeAliases)
      .set({ storeName, updatedAt: now })
      .where(
        and(
          eq(storeAliases.userId, userId),
          inArray(storeAliases.storeName, mergedStoreNames),
        ),
      );
  }

  if (aliases.length > 0) {
    await client
      .insert(storeAliases)
      .values(aliases.map((alias) => ({ userId, storeName, ...alias })))
      .onConflictDoUpdate({
        target: [storeAliases.userId, storeAliases.normalizedName],
        set: { storeName, updatedAt: now, name: sql`excluded.name` },
      });
  }

  await client
    .delete(storeAliases)
    .where(
      and(
        eq(storeAliases.userId, userId),
        eq(storeAliases.normalizedName, normalizedStoreName),
      ),
    );
}

async function removeAlias(id: string) {
  return await db.delete(storeAliases).where(eq(storeAliases.id, id)).returning();
}

export const storeRepo = {
  getAliases,
  getAliasByNormalizedName,
  getAlias,
  mergeAliases,
  removeAlias,
};
