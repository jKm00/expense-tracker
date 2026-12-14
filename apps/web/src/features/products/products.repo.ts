import { db, type DbClient } from "@/lib/db";
import { products, productTags, productAliases } from "./products.schema";
import { tags } from "../tags/tags.schema";
import { entries, transactions } from "../transactions/transactions.schema";
import { NewProduct, ProductTagRow, UpdateProduct } from "./products.models";
import {
  and,
  count,
  desc,
  eq,
  ilike,
  inArray,
  isNull,
  isNotNull,
  isNull as drizzleIsNull,
  notInArray,
  or,
  sql,
  sum,
} from "drizzle-orm";

async function getAll(userId: string) {
  return await db.query.products.findMany({
    with: {
      aliases: true,
      tags: true,
    },
    where: {
      userId,
      deletedAt: { isNull: true },
    },
  });
}

async function getPage(options: {
  userId: string;
  offset: number;
  limit: number;
  group?: "tagged" | "untagged" | "archived";
  search?: string;
}) {
  const archived = options.group === "archived";
  const searchPattern = options.search ? `%${options.search}%` : null;

  const productRows = await db
    .select({
      id: products.id,
    })
    .from(products)
    .leftJoin(productTags, eq(productTags.productId, products.id))
    .leftJoin(productAliases, eq(productAliases.productId, products.id))
    .where(
      and(
        eq(products.userId, options.userId),
        archived ? isNotNull(products.deletedAt) : drizzleIsNull(products.deletedAt),
        options.group === "tagged"
          ? isNotNull(productTags.tagId)
          : options.group === "untagged"
            ? drizzleIsNull(productTags.tagId)
            : undefined,
        searchPattern
          ? or(
              ilike(products.name, searchPattern),
              ilike(productAliases.name, searchPattern),
            )
          : undefined,
      ),
    )
    .groupBy(products.id)
    .orderBy(
      archived ? desc(products.deletedAt) : desc(products.createdAt),
      desc(products.id),
    )
    .limit(options.limit)
    .offset(options.offset);

  if (productRows.length === 0) {
    return [];
  }

  const pagedProducts = await db.query.products.findMany({
    with: {
      aliases: true,
      tags: true,
    },
    where: (product, { inArray }) =>
      inArray(
        product.id,
        productRows.map((row) => row.id),
      ),
  });

  const productMap = new Map(pagedProducts.map((product) => [product.id, product]));

  return productRows
    .map((row) => productMap.get(row.id))
    .filter(
      (product): product is NonNullable<(typeof pagedProducts)[number]> =>
        Boolean(product),
    );
}

async function getKpis(userId: string) {
  const [{ total }] = await db
    .select({
      total: count(products.id),
    })
    .from(products)
    .where(and(eq(products.userId, userId), isNull(products.deletedAt)));

  const [{ tagged }] = await db
    .select({
      tagged: count(sql`distinct ${products.id}`),
    })
    .from(products)
    .innerJoin(productTags, eq(productTags.productId, products.id))
    .where(and(eq(products.userId, userId), isNull(products.deletedAt)));

  const [{ archived }] = await db
    .select({
      archived: count(products.id),
    })
    .from(products)
    .where(and(eq(products.userId, userId), isNotNull(products.deletedAt)));

  return {
    total: Number(total ?? 0),
    tagged: Number(tagged ?? 0),
    archived: Number(archived ?? 0),
  };
}

async function getOne(id: string) {
  return await db.query.products.findFirst({
    with: {
      aliases: true,
      tags: true,
    },
    where: {
      id,
    },
  });
}

async function getOwnedIds(userId: string, productIds: string[]) {
  const rows = await db
    .select({ id: products.id })
    .from(products)
    .where(and(eq(products.userId, userId), inArray(products.id, productIds)));
  return rows.map((row) => row.id);
}

async function getTagRows(
  userId: string,
  productIds: string[],
): Promise<ProductTagRow[]> {
  if (productIds.length === 0) return [];

  return await db
    .select({
      productId: productTags.productId,
      tagId: tags.id,
      tagName: tags.name,
      tagColor: tags.color,
    })
    .from(productTags)
    .innerJoin(products, eq(productTags.productId, products.id))
    .innerJoin(tags, eq(productTags.tagId, tags.id))
    .where(
      and(
        eq(products.userId, userId),
        isNull(products.deletedAt),
        inArray(productTags.productId, productIds),
      ),
    );
}

async function getAlias(id: string) {
  return await db.query.productAliases.findFirst({
    where: {
      id,
    },
  });
}

async function getAliasByNormalizedName(productId: string, normalizedName: string) {
  return await db.query.productAliases.findFirst({
    where: {
      productId,
      normalizedName,
    },
  });
}

async function save(product: NewProduct) {
  return await db.insert(products).values(product).returning();
}

async function saveAlias(alias: { productId: string; name: string; normalizedName: string }) {
  return await db.insert(productAliases).values(alias).returning();
}

async function updateAlias(id: string, data: { name?: string; normalizedName?: string }) {
  return await db
    .update(productAliases)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(productAliases.id, id))
    .returning();
}

async function removeAlias(id: string) {
  return await db.delete(productAliases).where(eq(productAliases.id, id)).returning();
}

async function update(id: string, data: UpdateProduct) {
  return await db
    .update(products)
    .set(data)
    .where(eq(products.id, id))
    .returning();
}

async function remove(id: string) {
  return await db.delete(products).where(eq(products.id, id)).returning();
}

async function softDelete(id: string) {
  return await db
    .update(products)
    .set({ deletedAt: new Date() })
    .where(eq(products.id, id))
    .returning();
}

async function restore(id: string) {
  return await db
    .update(products)
    .set({ deletedAt: null, updatedAt: new Date() })
    .where(eq(products.id, id))
    .returning();
}

async function saveTagLink(productId: string, tagId: string) {
  return await db
    .insert(productTags)
    .values({
      productId,
      tagId,
    })
    .returning();
}

async function removeTagLink(productId: string, tagId: string) {
  return await db
    .delete(productTags)
    .where(
      and(eq(productTags.productId, productId), eq(productTags.tagId, tagId)),
    )
    .returning();
}

async function getStats(productId: string) {
  const [stats] = await db
    .select({
      purchaseCount: count(entries.id),
      totalQuantity: sql<number>`coalesce(${sum(entries.quantity)}, 0)`,
      totalSpent: sql<string>`coalesce(sum(case when ${entries.type} = 'expense' then ${entries.price} * ${entries.quantity} else 0 end), 0)`,
      totalIncome: sql<string>`coalesce(sum(case when ${entries.type} = 'income' then ${entries.price} * ${entries.quantity} else 0 end), 0)`,
      lastPurchasedAt: sql<Date | null>`max(${transactions.date})`,
    })
    .from(entries)
    .innerJoin(transactions, eq(entries.transactionId, transactions.id))
    .where(eq(entries.productId, productId));

  return {
    purchaseCount: Number(stats?.purchaseCount ?? 0),
    totalQuantity: Number(stats?.totalQuantity ?? 0),
    totalSpent: String(stats?.totalSpent ?? "0"),
    totalIncome: String(stats?.totalIncome ?? "0"),
    lastPurchasedAt: stats?.lastPurchasedAt ?? null,
  };
}

/**
 * Folds one product into another: its tags and aliases move over (skipping
 * ones the target already has), its name becomes an alias of the target and
 * it is archived, or deleted when asked.
 */
async function mergeInto(
  sourceId: string,
  target: { id: string; normalizedName: string },
  sourceAlias: { name: string; normalizedName: string } | null,
  keepAliasIds: string[],
  deleteSource: boolean,
  client: DbClient = db,
) {
  const sourceTags = await client
    .select({ tagId: productTags.tagId })
    .from(productTags)
    .where(eq(productTags.productId, sourceId));
  if (sourceTags.length > 0) {
    await client
      .insert(productTags)
      .values(sourceTags.map(({ tagId }) => ({ productId: target.id, tagId })))
      .onConflictDoNothing();
  }

  const targetAliasNames = client
    .select({ normalizedName: productAliases.normalizedName })
    .from(productAliases)
    .where(eq(productAliases.productId, target.id));
  await client
    .delete(productAliases)
    .where(
      and(
        eq(productAliases.productId, sourceId),
        or(
          eq(productAliases.normalizedName, target.normalizedName),
          inArray(productAliases.normalizedName, targetAliasNames),
        ),
      ),
    );
  // Aliases the caller keeps (another active product uses the name) stay with the source
  await client
    .update(productAliases)
    .set({ productId: target.id, updatedAt: new Date() })
    .where(
      and(
        eq(productAliases.productId, sourceId),
        keepAliasIds.length > 0 ? notInArray(productAliases.id, keepAliasIds) : undefined,
      ),
    );
  if (sourceAlias) {
    await client
      .insert(productAliases)
      .values({ productId: target.id, ...sourceAlias })
      .onConflictDoNothing();
  }

  // Nothing references the source anymore, so it can go for good
  if (deleteSource) {
    return await client.delete(products).where(eq(products.id, sourceId)).returning();
  }

  // An already archived source keeps its original archive date
  return await client
    .update(products)
    .set({ deletedAt: sql`coalesce(${products.deletedAt}, now())` })
    .where(eq(products.id, sourceId))
    .returning();
}

export const productRepo = {
  mergeInto,
  getAll,
  getPage,
  getKpis,
  getOne,
  getOwnedIds,
  getTagRows,
  getStats,
  save,
  saveTagLink,
  update,
  remove,
  softDelete,
  restore,
  removeTagLink,
  getAlias,
  getAliasByNormalizedName,
  saveAlias,
  updateAlias,
  removeAlias,
};
