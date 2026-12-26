import z from "zod";
import { localDateTimeSchema } from "@/utils/local-date-time";
import { entryTypes, transactionSources } from "./transactions.models";
import {
  positiveIntegerValidator,
  positiveNumberValidator,
} from "@/validators";

export const getTransactionsSchema = z.object({
  year: z.number().optional(),
  month: z.number().optional(),
});

export const getByReceiptSchema = z.object({ scanId: z.string().uuid() });

export const getTransactionSchema = z.object({
  transactionId: z.string(),
});

export const saveEntrySchema = z.object({
  product: z.object({
    id: z.string().nullable(),
    name: z.string(),
  }),
  quantity: positiveIntegerValidator,
  price: positiveNumberValidator,
  type: z.enum(entryTypes),
  tagIds: z.array(z.string()).default([]),
});

export type NewEntryDTO = z.input<typeof saveEntrySchema>;

export const saveTransactionSchema = z.object({
  store: z.string().optional(),
  description: z.string().optional(),
  source: z.enum(transactionSources),
  date: localDateTimeSchema,
  entries: saveEntrySchema.array().min(1, "Need at least one transaction item"),
});

export type NewTransactionDTO = z.infer<typeof saveTransactionSchema>;

export const deleteTransactionSchema = z.object({
  transactionId: z.string(),
});

export type DeleteTransactionDTO = z.infer<typeof deleteTransactionSchema>;

export const updateEntrySchema = saveEntrySchema.extend({
  id: z.string().optional(),
});

export type UpdateEntryDTO = z.input<typeof updateEntrySchema>;

export const updateTransactionSchema = z.object({
  transactionId: z.string(),
  store: z.string().optional(),
  description: z.string().optional(),
  source: z.enum(transactionSources),
  date: localDateTimeSchema,
  entries: updateEntrySchema
    .array()
    .min(1, "Need at least one transaction item"),
});

export type UpdateTransactionDTO = z.infer<typeof updateTransactionSchema>;

// Puts back a previous version of a transaction (undo), review flag included
export const restoreTransactionSchema = updateTransactionSchema.extend({
  // null clears the field, so a store added by a shortcut can be removed again
  store: z.string().nullable(),
  description: z.string().nullable(),
  needsReview: z.boolean(),
});

export type RestoreTransactionDTO = z.infer<typeof restoreTransactionSchema>;

export type GetTransactionsDTO = z.infer<typeof getTransactionsSchema>;
