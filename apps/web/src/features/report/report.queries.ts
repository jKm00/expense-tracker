import type { QueryResolver } from "@/lib/tanstack-query/query-resolvers";
import { queryOptions } from "@tanstack/react-query";
import { reportController } from "./report.controller";
import type { GetReportDTO, GetReportPurchasesDTO } from "./report.dtos";

export const REPORT_QUERY_KEY = "report";

function getReportOptions({ period, year, month }: GetReportDTO) {
  // A year report doesn't depend on the month, so all months share its cache.
  const normalizedMonth = period === "year" ? 0 : month;
  return queryOptions({
    queryKey: [REPORT_QUERY_KEY, period, year, normalizedMonth],
    queryFn: () =>
      reportController.getReport({ data: { period, year, month: normalizedMonth } }),
  });
}

function getReportPurchasesOptions(input: GetReportPurchasesDTO) {
  return queryOptions({
    queryKey: [REPORT_QUERY_KEY, "purchases", input],
    queryFn: () => reportController.getReportPurchases({ data: input }),
  });
}

export const reportQueries = {
  getReportOptions,
  getReportPurchasesOptions,
};

export const reportQueryResolver: Record<string, QueryResolver> = {
  [REPORT_QUERY_KEY]: ([, first, second, third]) => {
    if (first === "purchases") {
      const input = second as GetReportPurchasesDTO | undefined;
      return input && typeof input.year === "number" && typeof input.month === "number"
        ? getReportPurchasesOptions(input)
        : undefined;
    }
    const isValid =
      (first === "month" || first === "year") &&
      typeof second === "number" &&
      typeof third === "number";
    return isValid ? getReportOptions({ period: first, year: second, month: third }) : undefined;
  },
};
