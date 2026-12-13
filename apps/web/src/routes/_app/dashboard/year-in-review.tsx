import { createFileRoute, redirect } from "@tanstack/react-router";
import { Suspense } from "react";
import { yearInReviewQueries } from "@/features/year-in-review/year-in-review.queries";
import { YearInReviewLoader } from "@/features/year-in-review/components/year-in-review-loader";
import { isYearInReviewAvailable } from "@/features/year-in-review/year-in-review.utils";

export const Route = createFileRoute("/_app/dashboard/year-in-review")({
  beforeLoad: () => {
    if (!isYearInReviewAvailable()) throw redirect({ to: "/dashboard" });
  },
  loaderDeps: ({ search: { year } }) => ({ year }),
  loader: async ({ context, deps }) => {
    context.queryClient.prefetchQuery(
      yearInReviewQueries.getYearInReviewOptions(deps.year ?? new Date().getFullYear()),
    );
  },
  component: RouteComponent,
});

function RouteComponent() {
  const { year } = Route.useSearch();

  return (
    <Suspense
      fallback={
        <div className="fixed inset-0 z-50 grid place-items-center bg-gradient-to-br from-fuchsia-600 via-purple-700 to-indigo-900 text-white">
          <p className="animate-pulse text-lg font-semibold">Wrapping up your year…</p>
        </div>
      }
    >
      <YearInReviewLoader year={year ?? new Date().getFullYear()} />
    </Suspense>
  );
}
