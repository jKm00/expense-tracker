import { index, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { user } from "@/features/auth/auth.schema";

/**
 * Stores are free text on transactions and shortcuts. An alias maps another
 * spelling (e.g. "kiwi 501") to the store name it was merged into ("kiwi"),
 * so new transactions with that spelling get the merged name.
 */
export const storeAliases = pgTable(
  "store_aliases",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    normalizedName: text("normalized_name").notNull(),
    storeName: text("store_name").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("store_aliases_user_id_normalized_name_unique").on(
      table.userId,
      table.normalizedName,
    ),
    index("store_aliases_user_id_store_name_idx").on(table.userId, table.storeName),
  ],
);
