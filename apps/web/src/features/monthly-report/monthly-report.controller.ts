import { createServerFn } from "@tanstack/react-start";
import { authenticated } from "../auth/auth.utils";
import { monthlyReportService } from "./monthly-report.service";
import { getMonthlyReportSchema } from "./monthly-report.dtos";

const getMonthlyReport = createServerFn({ method: "GET" })
  .middleware([authenticated])
  .validator(getMonthlyReportSchema)
  .handler(async ({ context, data }) => {
    return await monthlyReportService.getMonthlyReport(
      context.user.id,
      data.year,
      data.month,
    );
  });

export const monthlyReportController = {
  getMonthlyReport,
};
