import { db, type DbClient } from "@/lib/db";
import { env } from "@/config/env";
import { drizzle } from "drizzle-orm/node-postgres";
import { and, eq, inArray, sql } from "drizzle-orm";
import {
  receiptItemMappings,
} from "./receipt-scanning.schema";
import { NewReceiptItemMapping } from "./receipt-scanning.models";


// The callback uses the normal pool. Lock holders must never exhaust that pool.
const locks = drizzle({ connection: { connectionString: env.DATABASE_URL, max: 2 } });

async function withScanLock<T>(scanId: string, run: () => Promise<T>) {
  return locks.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${scanId}, 0))`);
    return run();
  });
}

async function getMappingsByNames(
  userId: string,
  normalizedItemNames: string[],
  client: DbClient = db,
) {
  const uniqueNames = Array.from(new Set(normalizedItemNames)).filter(Boolean);
  if (uniqueNames.length === 0) {
    return [];
  }

  return await client
    .select()
    .from(receiptItemMappings)
    .where(
      and(
        eq(receiptItemMappings.userId, userId),
        inArray(receiptItemMappings.normalizedItemName, uniqueNames),
      ),
    );
}

async function getMappingByNormalizedName(
  userId: string,
  normalizedItemName: string,
  client: DbClient = db,
) {
  const [existing] = await client
    .select()
    .from(receiptItemMappings)
    .where(
      and(
        eq(receiptItemMappings.userId, userId),
        eq(receiptItemMappings.normalizedItemName, normalizedItemName),
      ),
    )
    .limit(1);

  return existing ?? null;
}

async function saveMapping(mapping: NewReceiptItemMapping, client: DbClient = db) {
  return await client
    .insert(receiptItemMappings)
    .values(mapping)
    .returning();
}

async function updateMapping(
  mappingId: string,
  data: Partial<NewReceiptItemMapping>,
  client: DbClient = db,
) {
  return await client
    .update(receiptItemMappings)
    .set(data)
    .where(eq(receiptItemMappings.id, mappingId))
    .returning();
}

async function deleteMappingsForProduct(productId: string, client: DbClient = db) {
  return await client
    .delete(receiptItemMappings)
    .where(eq(receiptItemMappings.productId, productId))
    .returning();
}

async function reassignProduct(
  fromProductId: string,
  toProductId: string,
  client: DbClient = db,
) {
  return await client
    .update(receiptItemMappings)
    .set({ productId: toProductId, updatedAt: new Date() })
    .where(eq(receiptItemMappings.productId, fromProductId))
    .returning({ id: receiptItemMappings.id });
}

export const receiptScanningRepo = {
  reassignProduct,
  withScanLock,
  getMappingsByNames,
  getMappingByNormalizedName,
  saveMapping,
  updateMapping,
  deleteMappingsForProduct,
};
