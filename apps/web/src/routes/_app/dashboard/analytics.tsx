import { createFileRoute } from "@tanstack/react-router";
import { Suspense } from "react";
import z from "zod";
import dayjs from "dayjs";
import { zodValidator } from "@tanstack/zod-adapter";
import {
  PageHeader,
  PageHeaderDescription,
  PageHeaderTitle,
} from "@/components/custom/page-header";
import { reportQueries } from "@/features/report/report.queries";
import { tagsQueries } from "@/features/tags/tags.queries";
import { ReportLoader } from "@/features/report/components/report-loader";
import { ReportSkeleton } from "@/features/report/components/report-skeleton";
import { ReportPeriodPicker } from "@/features/report/components/report-period-picker";

const analyticsSchema = z.object({
  period: z.enum(["month", "year"]).optional(),
  // Which list the explorer shows.
  tab: z.enum(["products", "tags", "stores"]).optional(),
  // The selected explorer item's key (see `getReportItemKey`).
  item: z.string().optional(),
  // Tag ids the explorer filters on: entries need all of `with` and none of `without`.
  with: z.string().array().optional(),
  without: z.string().array().optional(),
});

export const Route = createFileRoute("/_app/dashboard/analytics")({
  loaderDeps: ({ search }) => ({
    period: search.period,
    year: search.year,
    month: search.month,
    with: search.with,
    without: search.without,
  }),
  loader: ({ context, deps }) => {
    const input = {
      period: deps.period ?? "month",
      year: deps.year ?? dayjs().year(),
      month: deps.month ?? dayjs().month(),
    };
    void context.queryClient.prefetchQuery(reportQueries.getReportOptions(input));
    void context.queryClient.prefetchQuery(tagsQueries.getTagsOptions());
    if (deps.with?.length || deps.without?.length) {
      void context.queryClient.prefetchQuery(
        reportQueries.getReportExplorerOptions({
          ...input,
          withTags: deps.with,
          withoutTags: deps.without,
        }),
      );
    }
  },
  component: RouteComponent,
  validateSearch: zodValidator(analyticsSchema),
});

function RouteComponent() {
  return (
    <div className="space-y-4 md:space-y-5">
      <div className="@container/header flex items-center justify-between gap-3 @2xl/header:items-end">
        <PageHeader>
          <PageHeaderTitle>Analytics</PageHeaderTitle>
          <PageHeaderDescription>
            {/* Hidden on a phone, where every line above the report counts. */}
            <span className="max-sm:hidden">What stood out, and the numbers behind it</span>
          </PageHeaderDescription>
        </PageHeader>
        <ReportPeriodPicker />
      </div>
      <Suspense fallback={<ReportSkeleton />}>
        <ReportLoader />
      </Suspense>
    </div>
  );
}
