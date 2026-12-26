import type { LocalDateTime } from "@/utils/local-date-time";
import { db, type DbClient } from "@/lib/db";
import { entries, recurring, transactions } from "@/lib/db/schema";
import { products } from "@/features/products/products.schema";
import { NewRecurring, RecurringWithProduct, UpdateRecurring } from "./recurring.models";
import { and, count, eq, gte, inArray, isNull, lte, or, sql } from "drizzle-orm";

async function getAll(userId: string): Promise<RecurringWithProduct[]> {
  const rows = await db
    .select()
    .from(recurring)
    .innerJoin(products, eq(recurring.productId, products.id))
    .where(and(eq(products.userId, userId), isNull(recurring.deletedAt)));

  return rows.map((row) => ({
    ...row.recurring,
    products: row.products,
  }));
}

async function getOne(id: string) {
  return await db.query.recurring.findFirst({
    with: {
      products: true,
    },
    where: {
      id,
    },
  });
}

async function save(data: NewRecurring) {
  return await db.insert(recurring).values(data).returning();
}

async function update(id: string, data: UpdateRecurring) {
  return await db
    .update(recurring)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(recurring.id, id))
    .returning();
}

async function softDelete(id: string) {
  return await db
    .update(recurring)
    .set({ deletedAt: new Date() })
    .where(eq(recurring.id, id))
    .returning();
}

async function getActiveRecurringForDate(date: Date) {
  return await db
    .select({
      recurring,
      userId: products.userId,
      productName: products.name,
    })
    .from(recurring)
    .innerJoin(products, eq(recurring.productId, products.id))
    .where(
      and(
        eq(recurring.isActive, true),
        isNull(recurring.deletedAt),
        lte(recurring.start, date),
        or(isNull(recurring.end), gte(recurring.end, date)),
      ),
    );
}

/**
 * Whether this recurring item already created its transaction for the date.
 * Transactions from before `recurring_id` existed have none, so for those the
 * product is matched instead.
 */
async function hasTransactionForDate({
  userId,
  recurringId,
  productId,
  date,
}: {
  userId: string;
  recurringId: string;
  productId: string;
  date: LocalDateTime;
}) {
  const existing = await db
    .select({ id: transactions.id })
    .from(transactions)
    .innerJoin(entries, eq(entries.transactionId, transactions.id))
    .where(
      and(
        eq(transactions.source, "recurring"),
        eq(transactions.userId, userId),
        eq(transactions.date, date),
        or(
          eq(transactions.recurringId, recurringId),
          and(isNull(transactions.recurringId), eq(entries.productId, productId)),
        ),
      ),
    )
    .limit(1);

  return existing.length > 0;
}

async function reassignProduct(
  fromProductId: string,
  toProductId: string,
  client: DbClient = db,
) {
  return await client
    .update(recurring)
    .set({ productId: toProductId, updatedAt: new Date() })
    .where(eq(recurring.productId, fromProductId))
    .returning({ id: recurring.id });
}

const trimmedStore = sql<string>`trim(${recurring.store})`;

async function getStoreNames(userId: string) {
  const rows = await db
    .selectDistinct({ name: trimmedStore })
    .from(recurring)
    .innerJoin(products, eq(recurring.productId, products.id))
    .where(
      and(
        eq(products.userId, userId),
        isNull(recurring.deletedAt),
        sql`${trimmedStore} <> ''`,
      ),
    );
  return rows.map((row) => row.name);
}

async function renameStores(
  userId: string,
  storeNames: string[],
  newName: string,
  client: DbClient = db,
) {
  if (storeNames.length === 0) return [];

  const ownedProducts = client
    .select({ id: products.id })
    .from(products)
    .where(eq(products.userId, userId));

  return await client
    .update(recurring)
    .set({ store: newName, updatedAt: new Date() })
    .where(
      and(
        inArray(recurring.productId, ownedProducts),
        inArray(trimmedStore, storeNames),
      ),
    )
    .returning({ id: recurring.id });
}

async function countProductUses(productId: string) {
  const [row] = await db
    .select({ uses: count(recurring.id) })
    .from(recurring)
    .where(and(eq(recurring.productId, productId), isNull(recurring.deletedAt)));
  return Number(row?.uses ?? 0);
}

export const recurringRepo = {
  countProductUses,
  renameStores,
  getStoreNames,
  reassignProduct,
  getAll,
  getOne,
  save,
  update,
  softDelete,
  getActiveRecurringForDate,
  hasTransactionForDate,
};
