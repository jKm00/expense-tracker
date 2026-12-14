import { InferInsertModel, InferSelectModel } from "drizzle-orm";
import { storeAliases } from "./stores.schema";

export type StoreAlias = InferSelectModel<typeof storeAliases>;
export type NewStoreAlias = InferInsertModel<typeof storeAliases>;

export type Store = {
  name: string;
  visitCount: number;
  lastVisitedAt: Date | null;
  aliases: StoreAlias[];
};
