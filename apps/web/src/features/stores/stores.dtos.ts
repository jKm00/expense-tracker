import z from "zod";

const storeNameSchema = z
  .string()
  .trim()
  .min(1, "Store name is required")
  .max(120, "Store name must be at most 120 characters");

export const mergeStoresSchema = z.object({
  sourceNames: z.array(z.string().trim().min(1)).min(1, "Pick at least one store to merge"),
  targetName: storeNameSchema,
});

export type MergeStoresDTO = z.infer<typeof mergeStoresSchema>;

export const deleteStoreAliasSchema = z.object({
  aliasId: z.string(),
});

export type DeleteStoreAliasDTO = z.infer<typeof deleteStoreAliasSchema>;
