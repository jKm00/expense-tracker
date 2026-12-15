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
import { ReportLoader } from "@/features/report/components/report-loader";
import { ReportSkeleton } from "@/features/report/components/report-skeleton";
import { ReportPeriodPicker } from "@/features/report/components/report-period-picker";

const analyticsSchema = z.object({
  period: z.enum(["month", "year"]).optional(),
  // Which list the explorer shows.
  tab: z.enum(["products", "tags", "stores"]).optional(),
  // The selected explorer item's key (see `getReportItemKey`).
  item: z.string().optional(),
});

export const Route = createFileRoute("/_app/dashboard/analytics")({
  loaderDeps: ({ search: { period, year, month } }) => ({ period, year, month }),
  loader: ({ context, deps }) => {
    void context.queryClient.prefetchQuery(
      reportQueries.getReportOptions({
        period: deps.period ?? "month",
        year: deps.year ?? dayjs().year(),
        month: deps.month ?? dayjs().month(),
      }),
    );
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
