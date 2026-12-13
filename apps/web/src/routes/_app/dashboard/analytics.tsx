import {
  PageHeader,
  PageHeaderTitle,
  PageHeaderDescription,
} from "@/components/custom/page-header";
import { createFileRoute } from "@tanstack/react-router";
import { Suspense } from "react";
import z from "zod";
import { zodValidator } from "@tanstack/zod-adapter";
import { transactionQueries } from "@/features/transactions/transactions.queries";
import { recurringQueries } from "@/features/recurring/recurring.queries";
import { analyticsQueries } from "@/features/analytics/analytics.queries";
import { productQueries } from "@/features/products/products.queries";
import { tagsQueries } from "@/features/tags/tags.queries";
import { getComparisonDate } from "@/features/analytics/analytics.utils";
import { MonthSelect } from "@/components/custom/month-select";
import { AnalyticsContentSkeleton } from "@/features/analytics/components/analytics-skeletons";
import { AnalyticsLoader } from "@/features/analytics/components/analytics-loader";
import { CompareSelect } from "@/features/analytics/components/compare.select";

const anaylyticsSchema = z.object({
  comparison: z.enum(["year", "month"]).optional(),
});

export const Route = createFileRoute("/_app/dashboard/analytics")({
  loaderDeps: ({ search: { month, year, comparison } }) => ({
    month,
    year,
    comparison,
  }),
  loader: ({ context, deps }) => {
    // Prefetch current month transactions
    void context.queryClient.prefetchQuery(
      transactionQueries.getTransactionsOptions(deps.year, deps.month),
    );

    // Prefetch comparison month transactions
    const { compareYear, compareMonth } = getComparisonDate(
      deps.year,
      deps.month,
      deps.comparison,
    );
    void context.queryClient.prefetchQuery(
      transactionQueries.getTransactionsOptions(compareYear, compareMonth),
    );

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
  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <PageHeader>
          <PageHeaderTitle>Analytics</PageHeaderTitle>
          <PageHeaderDescription>
            Insights into your spending habits
          </PageHeaderDescription>
        </PageHeader>

        <div className="flex flex-wrap items-center gap-2 lg:justify-end">
          <MonthSelect
            from="/_app/dashboard/analytics"
            to="/dashboard/analytics"
          />
          <CompareSelect className="h-8 w-[180px]" />
        </div>
      </div>

      <Suspense fallback={<AnalyticsContentSkeleton />}>
        <AnalyticsLoader />
      </Suspense>
    </div>
  );
}
