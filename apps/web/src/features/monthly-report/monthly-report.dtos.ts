import z from "zod";

export const getMonthlyReportSchema = z.object({
  year: z.number().int().min(2000).max(2100),
  month: z.number().int().min(0).max(11),
});

export type GetMonthlyReportDTO = z.infer<typeof getMonthlyReportSchema>;
