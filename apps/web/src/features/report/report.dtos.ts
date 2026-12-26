import z from "zod";
import { insightKinds } from "./report.constants";

export const getReportSchema = z.object({
  period: z.enum(["month", "year"]),
  year: z.number().int().min(2000).max(2100),
  /** Ignored for a year report. */
  month: z.number().int().min(0).max(11),
});

export type GetReportDTO = z.infer<typeof getReportSchema>;

/** Entries must have every tag in `withTags` and none in `withoutTags`. */
const tagFilterShape = {
  withTags: z.string().array().max(50).optional(),
  withoutTags: z.string().array().max(50).optional(),
};

export type ReportTagFilter = {
  withTags?: string[];
  withoutTags?: string[];
};

export const getReportItemSchema = getReportSchema.extend({
  kind: z.enum(["products", "tags", "stores"]),
  /** The item's key from `getReportItemKey`. */
  itemKey: z.string().min(1).max(500),
  ...tagFilterShape,
});

export type GetReportItemDTO = z.infer<typeof getReportItemSchema>;

export const restoreInsightSchema = z.object({
  kind: z.enum(insightKinds),
  subject: z.string().max(500),
});

export type RestoreInsightDTO = z.infer<typeof restoreInsightSchema>;

export const dismissInsightSchema = restoreInsightSchema.extend({
  name: z.string().max(500).nullable(),
});

export type DismissInsightDTO = z.infer<typeof dismissInsightSchema>;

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
    ...tagFilterShape,
  })
  .refine((data) => (data.kind === undefined) === (data.itemKey === undefined), {
    message: "kind and itemKey go together",
  });

export type GetReportPurchasesDTO = z.infer<typeof getReportPurchasesSchema>;
