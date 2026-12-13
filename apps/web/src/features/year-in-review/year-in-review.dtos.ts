import z from "zod";

export const getYearInReviewSchema = z.object({
  year: z.number().int().min(2000).max(2100),
});

export type GetYearInReviewDTO = z.infer<typeof getYearInReviewSchema>;

export const getYearItemPurchasesSchema = z.object({
  year: z.number().int().min(2000).max(2100),
  kind: z.enum(["products", "tags", "stores"]),
  /** The item's key from `getYearDetailsItemKey`. */
  itemKey: z.string().min(1),
  month: z.number().int().min(0).max(11),
});

export type GetYearItemPurchasesDTO = z.infer<typeof getYearItemPurchasesSchema>;
