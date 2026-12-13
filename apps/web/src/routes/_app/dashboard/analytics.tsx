import {
  PageHeader,
  PageHeaderTitle,
  PageHeaderDescription,
} from "@/components/custom/page-header";
import { createFileRoute } from "@tanstack/react-router";
import { Activity, Suspense } from "react";
import z from "zod";
import dayjs from "dayjs";
import { zodValidator } from "@tanstack/zod-adapter";
import { transactionQueries } from "@/features/transactions/transactions.queries";
import { recurringQueries } from "@/features/recurring/recurring.queries";
import { analyticsQueries } from "@/features/analytics/analytics.queries";
import { productQueries } from "@/features/products/products.queries";
import { tagsQueries } from "@/features/tags/tags.queries";
import { monthlyReportQueries } from "@/features/monthly-report/monthly-report.queries";
import { getComparisonMonths } from "@/features/analytics/analytics.utils";
import { MonthSelect } from "@/components/custom/month-select";
import { AnalyticsContentSkeleton } from "@/features/analytics/components/analytics-skeletons";
import { AnalyticsLoader } from "@/features/analytics/components/analytics-loader";
import { CompareSelect } from "@/features/analytics/components/compare.select";
import { AnalyticsTabs } from "@/features/analytics/components/analytics-tabs";
import { MonthlyReportLoader } from "@/features/monthly-report/components/monthly-report-loader";
import { MonthlyReportSkeleton } from "@/features/monthly-report/components/monthly-report-skeleton";

const anaylyticsSchema = z.object({
  // Defaults to the average of the last 3 months.
  comparison: z.enum(["average", "month", "year"]).optional(),
  // The report is the default view; "explore" is the drill-down dashboard.
  view: z.enum(["report", "explore"]).optional(),
  // Explore drill-down, see `parseAnalyticsFocus`.
  focus: z.string().optional(),
  // Set by report links, so closing the drill-down sheet goes back there.
  from: z.enum(["report"]).optional(),
});

export const Route = createFileRoute("/_app/dashboard/analytics")({
  loaderDeps: ({ search: { month, year, comparison } }) => ({
    month,
    year,
    comparison,
  }),
  // Both tabs' data is prefetched (without waiting), so switching tabs or
  // following a report link renders from cache instead of a skeleton.
  loader: ({ context, deps }) => {
    void context.queryClient.prefetchQuery(
      monthlyReportQueries.getMonthlyReportOptions(
        deps.year ?? dayjs().year(),
        deps.month ?? dayjs().month(),
      ),
    );

    // Prefetch current month transactions
    void context.queryClient.prefetchQuery(
      transactionQueries.getTransactionsOptions(deps.year, deps.month),
    );

    // Prefetch the comparison months' transactions
    for (const { year, month } of getComparisonMonths(
      deps.year,
      deps.month,
      deps.comparison,
    )) {
      void context.queryClient.prefetchQuery(
        transactionQueries.getTransactionsOptions(year, month),
      );
    }

    // Prefetch recurring entries for the recurring expenses chart
    void context.queryClient.prefetchQuery(recurringQueries.getRecurringsOptions());
    void context.queryClient.prefetchQuery(analyticsQueries.getPreferencesOptions());
    void context.queryClient.prefetchQuery(productQueries.getProductsOptions());
    void context.queryClient.prefetchQuery(tagsQueries.getTagsOptions());
  },
  component: RouteComponent,
  validateSearch: zodValidator(anaylyticsSchema),
});

function RouteComponent() {
  const { view = "report" } = Route.useSearch();
  const isReport = view === "report";


  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <PageHeader>
          <PageHeaderTitle>Analytics</PageHeaderTitle>
          <PageHeaderDescription>
            {isReport
              ? "Your month at a glance, and what stood out"
              : "Dig into every number behind your spending"}
          </PageHeaderDescription>
        </PageHeader>

        <div className="flex flex-wrap items-center gap-2 lg:justify-end">
          <MonthSelect
            from="/_app/dashboard/analytics"
            to="/dashboard/analytics"
          />
          {!isReport && <CompareSelect className="h-8 w-[210px]" />}
        </div>
      </div>

      <AnalyticsTabs view={view} />

      {/* Both tabs stay mounted: the hidden one renders in the background at
          low priority, so switching tabs (or following a report link) only
          flips which one is visible. */}
      <Activity mode={isReport ? "visible" : "hidden"}>
        <Suspense fallback={<MonthlyReportSkeleton />}>
          <MonthlyReportLoader />
        </Suspense>
      </Activity>
      <Activity mode={isReport ? "hidden" : "visible"}>
        <Suspense fallback={<AnalyticsContentSkeleton />}>
          <AnalyticsLoader />
        </Suspense>
      </Activity>
    </div>
  );
}
