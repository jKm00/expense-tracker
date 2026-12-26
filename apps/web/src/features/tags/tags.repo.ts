import { db } from "@/lib/db";
import { NewTag, NewTagAlias, UpdateTag } from "./tags.models";
import { tagAliases, tags } from "./tags.schema";
import { productTags } from "../products/products.schema";
import { and, count, desc, eq, exists, ilike, or, sql } from "drizzle-orm";

async function getAll(userId: string) {
  return await db.query.tags.findMany({
    with: {
      aliases: true,
      products: true,
    },
    where: {
      userId,
    },
  });
}

async function getPage(options: {
  userId: string;
  offset: number;
  limit: number;
  search?: string;
}) {
  const referenceCount = sql<number>`count(${productTags.productId})::int`;
  const searchPattern = options.search ? `%${options.search}%` : null;

  const tagRows = await db
    .select({
      id: tags.id,
      referenceCount,
    })
    .from(tags)
    .leftJoin(productTags, eq(productTags.tagId, tags.id))
    .where(
      and(
        eq(tags.userId, options.userId),
        // A subquery rather than a join, which would multiply the reference count
        searchPattern
          ? or(
              ilike(tags.name, searchPattern),
              exists(
                db
                  .select({ id: tagAliases.id })
                  .from(tagAliases)
                  .where(
                    and(
                      eq(tagAliases.tagId, tags.id),
                      ilike(tagAliases.name, searchPattern),
                    ),
                  ),
              ),
            )
          : undefined,
      ),
    )
    .groupBy(tags.id)
    .orderBy(desc(referenceCount), desc(tags.createdAt), desc(tags.id))
    .limit(options.limit)
    .offset(options.offset);

  if (tagRows.length === 0) {
    return [];
  }

  const pagedTags = await db.query.tags.findMany({
    with: {
      aliases: true,
      products: true,
    },
    where: (tag, { inArray }) => inArray(tag.id, tagRows.map((row) => row.id)),
  });

  const tagMap = new Map(pagedTags.map((tag) => [tag.id, tag]));

  return tagRows
    .map((row) => tagMap.get(row.id))
    .filter((tag): tag is NonNullable<(typeof pagedTags)[number]> => Boolean(tag));
}

async function getKpis(userId: string) {
  const referenceCount = sql<number>`count(${productTags.productId})::int`;

  const [summary] = await db
    .select({
      count: count(tags.id),
      totalReferences: sql<number>`coalesce(sum(ref_counts.reference_count), 0)`,
    })
    .from(tags)
    .leftJoin(
      sql`(
        select ${productTags.tagId} as tag_id, count(${productTags.productId})::int as reference_count
        from ${productTags}
        group by ${productTags.tagId}
      ) as ref_counts`,
      sql`ref_counts.tag_id = ${tags.id}`,
    )
    .where(eq(tags.userId, userId));

  const [mostUsed] = await db
    .select({
      name: tags.name,
    })
    .from(tags)
    .leftJoin(productTags, eq(productTags.tagId, tags.id))
    .where(eq(tags.userId, userId))
    .groupBy(tags.id)
    .orderBy(desc(referenceCount), desc(tags.createdAt), desc(tags.id))
    .limit(1);

  return {
    count: Number(summary?.count ?? 0),
    totalReferences: Number(summary?.totalReferences ?? 0),
    mostUsedTagName: mostUsed?.name ?? null,
  };
}

async function getFirst(id: string) {
  return await db.query.tags.findFirst({
    with: {
      aliases: true,
      products: true,
    },
    where: {
      id,
    },
  });
}

async function getFirstByName(userId: string, tagName: string) {
  return await db.query.tags.findFirst({
    with: {
      aliases: true,
      products: true,
    },
    where: {
      userId,
      name: tagName,
    },
  });
}

async function save(tag: NewTag) {
  return await db.insert(tags).values(tag).returning();
}

async function update(id: string, data: UpdateTag) {
  return await db
    .update(tags)
    .set(data)
    .where(eq(tags.id, id))
    .returning();
}

async function remove(tagId: string) {
  return await db.delete(tags).where(eq(tags.id, tagId)).returning();
}

async function getAlias(id: string) {
  return await db.query.tagAliases.findFirst({ where: { id } });
}

async function getAliasByNormalizedName(tagId: string, normalizedName: string) {
  return await db.query.tagAliases.findFirst({
    where: { tagId, normalizedName },
  });
}

async function saveAlias(alias: NewTagAlias) {
  return await db.insert(tagAliases).values(alias).returning();
}

async function updateAlias(
  id: string,
  data: Pick<NewTagAlias, "name" | "normalizedName">,
) {
  return await db
    .update(tagAliases)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(tagAliases.id, id))
    .returning();
}

async function removeAlias(id: string) {
  return await db.delete(tagAliases).where(eq(tagAliases.id, id)).returning();
}

export const tagsRepo = {
  getAll,
  getPage,
  getKpis,
  getFirst,
  getFirstByName,
  save,
  update,
  remove,
  getAlias,
  getAliasByNormalizedName,
  saveAlias,
  updateAlias,
  removeAlias,
};
