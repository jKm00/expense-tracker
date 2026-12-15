import z from "zod";

export const getReportSchema = z.object({
  period: z.enum(["month", "year"]),
  year: z.number().int().min(2000).max(2100),
  /** Ignored for a year report. */
  month: z.number().int().min(0).max(11),
});

export type GetReportDTO = z.infer<typeof getReportSchema>;

export const getReportPurchasesSchema = z
  .object({
    year: z.number().int().min(2000).max(2100),
    month: z.number().int().min(0).max(11),
    /** A single day; the whole month without it. */
    day: z.number().int().min(1).max(31).optional(),
    /** Only what was counted for this explorer item. */
    kind: z.enum(["products", "tags", "stores"]).optional(),
    /** The item's key from `getReportItemKey`. */
    itemKey: z.string().min(1).optional(),
  })
  .refine((data) => (data.kind === undefined) === (data.itemKey === undefined), {
    message: "kind and itemKey go together",
  });

export type GetReportPurchasesDTO = z.infer<typeof getReportPurchasesSchema>;
