import z from "zod";
import { recurringIntervals } from "./recurring.models";
import { entryTypes } from "../transactions/transactions.models";
import { positiveNumberValidator } from "@/validators";

const storeSchema = z.string().trim().max(120, "Store must be at most 120 characters");

export const getRecurringSchema = z.object({
  recurringId: z.string(),
});

export type GetRecurringDTO = z.infer<typeof getRecurringSchema>;

export const createRecurringSchema = z.object({
  product: z.object({
    id: z.string().nullable(),
    name: z.string(),
  }),
  store: storeSchema.optional(),
  price: positiveNumberValidator,
  interval: z.enum(recurringIntervals),
  type: z.enum(entryTypes),
  start: z.date(),
  end: z.date().optional(),
  isActive: z.boolean(),
});

export type CreateRecurringDTO = z.infer<typeof createRecurringSchema>;

export const updateRecurringSchema = z.object({
  recurringId: z.string(),
  product: z
    .object({
      id: z.string().nullable(),
      name: z.string(),
    })
    .optional(),
  store: storeSchema.optional(),
  price: positiveNumberValidator.optional(),
  interval: z.enum(recurringIntervals).optional(),
  type: z.enum(entryTypes).optional(),
  start: z.date().optional(),
  end: z.date().nullable().optional(),
  isActive: z.boolean().optional(),
});

export type UpdateRecurringDTO = z.infer<typeof updateRecurringSchema>;

export const deleteRecurringSchema = z.object({
  recurringId: z.string(),
});

export type DeleteRecurringDTO = z.infer<typeof deleteRecurringSchema>;

export const processRecurringJobSchema = z.object({
  jobToken: z.string(),
});

export type ProcessRecurringJobDTO = z.infer<typeof processRecurringJobSchema>;
