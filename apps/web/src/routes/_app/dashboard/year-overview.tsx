import { createFileRoute } from "@tanstack/react-router";
import { Suspense } from "react";
import z from "zod";
import { zodValidator } from "@tanstack/zod-adapter";
import {
  PageHeader,
  PageHeaderDescription,
  PageHeaderTitle,
} from "@/components/custom/page-header";
import { yearInReviewQueries } from "@/features/year-in-review/year-in-review.queries";
import { YearOverviewLoader } from "@/features/year-in-review/components/year-overview-loader";
import { YearOverviewSkeleton } from "@/features/year-in-review/components/year-overview-skeleton";
import { YearSelect } from "@/features/year-in-review/components/year-select";

const yearOverviewSchema = z.object({
  // Which list the explorer shows.
  tab: z.enum(["products", "tags", "stores"]).optional(),
  // The selected item's key (see `itemKey`), so a product/tag can be linked to.
  item: z.string().optional(),
});

export const Route = createFileRoute("/_app/dashboard/year-overview")({
  loaderDeps: ({ search: { year } }) => ({ year }),
  loader: ({ context, deps }) => {
    void context.queryClient.prefetchQuery(
      yearInReviewQueries.getYearDetailsOptions(deps.year ?? new Date().getFullYear()),
    );
  },
  validateSearch: zodValidator(yearOverviewSchema),
  component: RouteComponent,
});

function RouteComponent() {
  const { year = new Date().getFullYear() } = Route.useSearch();

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <PageHeader>
          <PageHeaderTitle>Year overview</PageHeaderTitle>
          <PageHeaderDescription>
            Every product, tag and store of your year
          </PageHeaderDescription>
        </PageHeader>
        <YearSelect year={year} />
      </div>

      <Suspense fallback={<YearOverviewSkeleton />}>
        <YearOverviewLoader year={year} />
      </Suspense>
    </div>
  );
}
