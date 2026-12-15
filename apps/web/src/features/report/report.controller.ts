import { createServerFn } from "@tanstack/react-start";
import { authenticated } from "../auth/auth.utils";
import { reportService } from "./report.service";
import { getReportPurchasesSchema, getReportSchema } from "./report.dtos";

const getReport = createServerFn({ method: "GET" })
  .middleware([authenticated])
  .validator(getReportSchema)
  .handler(async ({ context, data }) => {
    return await reportService.getReport(context.user.id, data);
  });

const getReportPurchases = createServerFn({ method: "GET" })
  .middleware([authenticated])
  .validator(getReportPurchasesSchema)
  .handler(async ({ context, data }) => {
    return await reportService.getReportPurchases(context.user.id, data);
  });

export const reportController = {
  getReport,
  getReportPurchases,
};
