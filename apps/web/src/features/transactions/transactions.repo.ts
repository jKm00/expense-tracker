import type { LocalDateTime } from "@/utils/local-date-time";
import { db, type DbClient } from "@/lib/db";
import { entries, entryTags, transactions } from "@/lib/db/schema";
import { NewEntry, NewTransaction } from "./transactions.models";
import { and, count, desc, eq, gte, inArray, isNotNull, lt, max, sql } from "drizzle-orm";

/** Dated from `start` up to, but not including, `end`. */
async function getAll(userId: string, start: LocalDateTime, end: LocalDateTime) {
  return await db.query.transactions.findMany({
    with: {
      entries: {
        with: {
          products: {
            with: {
              tags: true,
            },
          },
          tags: true,
        },
      },
    },
    where: {
      userId,
      date: { gte: start, lt: end },
    },
    orderBy: (transaction, { desc }) => [
      desc(transaction.date),
      desc(transaction.id),
    ],
  });
}

async function getNeedingReview(userId: string) {
  return await db.query.transactions.findMany({
    with: {
      entries: {
        with: {
          products: {
            with: {
              tags: true,
            },
          },
          tags: true,
        },
      },
    },
    where: {
      userId,
      needsReview: true,
    },
    orderBy: (transaction, { desc }) => [
      desc(transaction.date),
      desc(transaction.id),
    ],
  });
}

async function getKpis(userId: string, start: LocalDateTime, end: LocalDateTime) {
  const [{ transactionCount }] = await db
    .select({
      transactionCount: count(transactions.id),
    })
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, userId),
        gte(transactions.date, start),
        lt(transactions.date, end),
      ),
    );

  const [{ totalEntries }] = await db
    .select({
      totalEntries: sql<number>`coalesce(sum(${entries.quantity}), 0)`,
    })
    .from(entries)
    .innerJoin(transactions, eq(entries.transactionId, transactions.id))
    .where(
      and(
        eq(transactions.userId, userId),
        gte(transactions.date, start),
        lt(transactions.date, end),
      ),
    );

  return {
    transactionCount: Number(transactionCount ?? 0),
    totalEntries: Number(totalEntries ?? 0),
  };
}

async function getOne(id: string, client: DbClient = db) {
  return await client.query.transactions.findFirst({
    with: {
      entries: {
        with: {
          products: {
            with: {
              tags: true,
            },
          },
          tags: true,
        },
      },
    },
    where: {
      id,
    },
  });
}

async function save(transaction: NewTransaction) {
  return await db.insert(transactions).values(transaction).returning();
}

async function saveEntry(entry: NewEntry, client: DbClient = db) {
  return await client.insert(entries).values(entry).returning();
}

async function remove(transactionId: string) {
  return await db
    .delete(transactions)
    .where(eq(transactions.id, transactionId))
    .returning();
}

async function update(id: string, transaction: Partial<NewTransaction>, client: DbClient = db) {
  return await client
    .update(transactions)
    .set({ ...transaction, updatedAt: new Date() })
    .where(eq(transactions.id, id))
    .returning();
}

async function updateEntry(id: string, entry: Partial<NewEntry>, client: DbClient = db) {
  return await client
    .update(entries)
    .set(entry)
    .where(eq(entries.id, id))
    .returning();
}

async function removeEntry(entryId: string, client: DbClient = db) {
  return await client.delete(entries).where(eq(entries.id, entryId)).returning();
}

async function saveEntryTagLink(entryId: string, tagId: string, client: DbClient = db) {
  return await client.insert(entryTags).values({ entryId, tagId }).returning();
}

async function removeAllEntryTagLinks(entryId: string, client: DbClient = db) {
  return await client.delete(entryTags).where(eq(entryTags.entryId, entryId)).returning();
}

async function reassignProduct(
  fromProductId: string,
  toProductId: string,
  client: DbClient = db,
) {
  return await client
    .update(entries)
    .set({ productId: toProductId })
    .where(eq(entries.productId, fromProductId))
    .returning({ id: entries.id });
}

const trimmedStore = sql<string>`trim(${transactions.store})`;

async function getStores(userId: string) {
  return await db
    .select({
      name: trimmedStore,
      visitCount: count(transactions.id),
      lastVisitedAt: max(transactions.date),
    })
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, userId),
        isNotNull(transactions.store),
        sql`${trimmedStore} <> ''`,
      ),
    )
    .groupBy(trimmedStore)
    .orderBy(desc(count(transactions.id)), trimmedStore);
}

async function renameStores(
  userId: string,
  storeNames: string[],
  newName: string,
  client: DbClient = db,
) {
  if (storeNames.length === 0) return [];

  return await client
    .update(transactions)
    .set({ store: newName, updatedAt: new Date() })
    .where(and(eq(transactions.userId, userId), inArray(trimmedStore, storeNames)))
    .returning({ id: transactions.id });
}

async function countProductUses(productId: string) {
  const [row] = await db
    .select({ uses: count(sql`distinct ${entries.transactionId}`) })
    .from(entries)
    .where(eq(entries.productId, productId));
  return Number(row?.uses ?? 0);
}

async function getByReceipt(userId: string, scanId: string) {
  return await db.query.transactions.findMany({
    columns: { id: true, store: true, description: true, date: true, totalPrice: true },
    where: { userId, receiptScanId: scanId },
    orderBy: (transaction, { desc }) => [desc(transaction.date), desc(transaction.id)],
  });
}

async function unlinkReceipt(userId: string, scanId: string) {
  await db.update(transactions).set({ receiptScanId: null }).where(
    and(eq(transactions.userId, userId), eq(transactions.receiptScanId, scanId)),
  );
}

export const transactionRepo = {
  getByReceipt,
  unlinkReceipt,
  countProductUses,
  reassignProduct,
  getStores,
  renameStores,
  getAll,
  getNeedingReview,
  getKpis,
  getOne,
  save,
  saveEntry,
  remove,
  update,
  updateEntry,
  removeEntry,
  saveEntryTagLink,
  removeAllEntryTagLinks,
};
