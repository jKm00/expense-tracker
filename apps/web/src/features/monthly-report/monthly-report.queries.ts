import type { QueryResolver } from "@/lib/tanstack-query/query-resolvers";
import { queryOptions } from "@tanstack/react-query";
import { monthlyReportController } from "./monthly-report.controller";

export const MONTHLY_REPORT_QUERY_KEY = "monthly-report";

function getMonthlyReportOptions(year: number, month: number) {
  return queryOptions({
    queryKey: [MONTHLY_REPORT_QUERY_KEY, year, month],
    queryFn: () =>
      monthlyReportController.getMonthlyReport({ data: { year, month } }),
  });
}

export const monthlyReportQueries = {
  getMonthlyReportOptions,
};

export const monthlyReportQueryResolver: Record<string, QueryResolver> = {
  [MONTHLY_REPORT_QUERY_KEY]: ([, year, month]) =>
    typeof year === "number" && typeof month === "number"
      ? getMonthlyReportOptions(year, month)
      : undefined,
};
