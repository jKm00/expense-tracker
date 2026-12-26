import { createServerFn } from "@tanstack/react-start";
import { getUserNow } from "@/lib/user-clock";
import { authenticated } from "../auth/auth.utils";
import { reportService } from "./report.service";
import { singleFlight } from "@/lib/tanstack-query/single-flight";
import { REPORT_QUERY_KEY } from "./report.queries";
import {
  dismissInsightSchema,
  getReportExplorerSchema,
  getReportPurchasesSchema,
  getReportSchema,
  restoreInsightSchema,
} from "./report.dtos";

const getReport = createServerFn({ method: "GET" })
  .middleware([authenticated])
  .validator(getReportSchema)
  .handler(async ({ context, data }) => {
    return await reportService.getReport(context.user.id, data, getUserNow());
  });

const getReportPurchases = createServerFn({ method: "GET" })
  .middleware([authenticated])
  .validator(getReportPurchasesSchema)
  .handler(async ({ context, data }) => {
    return await reportService.getReportPurchases(context.user.id, data, getUserNow());
  });

const getReportExplorer = createServerFn({ method: "GET" })
  .middleware([authenticated])
  .validator(getReportExplorerSchema)
  .handler(async ({ context, data }) => {
    return await reportService.getReportExplorer(context.user.id, data, getUserNow());
  });

const dismissInsight = createServerFn({ method: "POST" })
  .middleware([authenticated, singleFlight(() => [REPORT_QUERY_KEY])])
  .validator(dismissInsightSchema)
  .handler(async ({ context, data }) => {
    return await reportService.dismissInsight(context.user.id, data);
  });

const restoreInsight = createServerFn({ method: "POST" })
  .middleware([authenticated, singleFlight(() => [REPORT_QUERY_KEY])])
  .validator(restoreInsightSchema)
  .handler(async ({ context, data }) => {
    return await reportService.restoreInsight(context.user.id, data);
  });

export const reportController = {
  getReport,
  getReportPurchases,
  getReportExplorer,
  dismissInsight,
  restoreInsight,
};
