import type { LocalDateTime } from "@/utils/local-date-time";
import { InferInsertModel, InferSelectModel } from "drizzle-orm";
import { storeAliases } from "./stores.schema";

export type StoreAlias = InferSelectModel<typeof storeAliases>;
export type NewStoreAlias = InferInsertModel<typeof storeAliases>;

export type Store = {
  name: string;
  visitCount: number;
  lastVisitedAt: LocalDateTime | null;
  aliases: StoreAlias[];
};
