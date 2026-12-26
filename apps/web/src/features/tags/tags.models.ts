import { InferInsertModel, InferSelectModel } from "drizzle-orm";
import { tagAliases, tags } from "./tags.schema";
import { Product } from "../products/products.models";

export type Tag = InferSelectModel<typeof tags>;
export type TagAlias = InferSelectModel<typeof tagAliases>;
export type NewTagAlias = InferInsertModel<typeof tagAliases>;
export type TagWithAliases = Tag & { aliases: TagAlias[] };
export type TagWithProduct = TagWithAliases & { products: Product[] };

export type NewTag = InferInsertModel<typeof tags>;
export type UpdateTag = Partial<
  Omit<NewTag, "id" | "userId" | "createdAt" | "updatedAt">
>;

export type TagPage = {
  tags: TagWithProduct[];
  nextOffset: number | null;
  hasMore: boolean;
};

export type TagKpis = {
  count: number;
  averageReferences: number;
  mostUsedTagName: string | null;
};
