import z from "zod";

export const getYearInReviewSchema = z.object({
  year: z.number().int().min(2000).max(2100),
});

export type GetYearInReviewDTO = z.infer<typeof getYearInReviewSchema>;

