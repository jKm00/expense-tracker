import { SplitView } from "@/components/custom/split-view";
import { KpiCard } from "@/features/analytics/components/kpi-card";
import { Store, Receipt, Tags } from "lucide-react";
import z from "zod";
import {
  ExpectedError,
  ExpectedErrorMessage,
  ExpectedErrorTitle,
} from "@/components/custom/errors/expected-error";
import { UnexpectedError } from "@/components/custom/errors/unexpected-error";
import {
  PageHeader,
  PageHeaderDescription,
  PageHeaderTitle,
} from "@/components/custom/page-header";
import { SkeletonList } from "@/components/custom/skeletons/skeleton-list";
import { Skeleton } from "@/components/ui/skeleton";
import { StoreList } from "@/features/stores/components/store-list";
import { storeQueries } from "@/features/stores/stores.queries";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Suspense } from "react";

export const Route = createFileRoute("/_app/dashboard/stores")({
  validateSearch: z.object({ store: z.string().optional() }),
  loader: ({ context }) => {
    void context.queryClient.prefetchQuery(storeQueries.getStoresOptions());
  },
  component: RouteComponent,
});

function RouteComponent() {
  const { store } = Route.useSearch();
  return (
    <SplitView
      to="/dashboard/stores"
      selectedId={store}
      header={
        <PageHeader>
          <PageHeaderTitle>Stores</PageHeaderTitle>
          <PageHeaderDescription>
            Merge different spellings of the same store
          </PageHeaderDescription>
        </PageHeader>
      }
      overviewLabel="Store overview"
      overview={<StoreOverview />}
    >
      {(wide) => (
        <Suspense fallback={<StoresSkeleton />}>
          <StoresContent wide={wide} />
        </Suspense>
      )}
    </SplitView>
  );
}
function StoreOverview() {
  const {
    data: [error, stores],
    error: unexpected,
  } = useSuspenseQuery(storeQueries.getStoresOptions());
  if (error || unexpected) return <UnexpectedError />;
  return (
    <div className="grid grid-cols-3 gap-3">
      <KpiCard
        title="Stores"
        value={String(stores.length)}
        icon={Store}
        subtitle="All stores"
      />
      <KpiCard
        title="Transactions"
        value={String(stores.reduce((sum, s) => sum + s.visitCount, 0))}
        icon={Receipt}
        subtitle="With a store"
      />
      <KpiCard
        title="Aliases"
        value={String(stores.reduce((sum, s) => sum + s.aliases.length, 0))}
        icon={Tags}
        subtitle="Alternate names"
      />
    </div>
  );
}
function StoresSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Skeleton className="h-9 flex-1" />
        <Skeleton className="h-9 w-40" />
      </div>
      <SkeletonList rows={6} />
    </div>
  );
}

function StoresContent({ wide }: { wide: boolean }) {
  const {
    data: [expectedError, stores],
    error: unexpectedError,
  } = useSuspenseQuery(storeQueries.getStoresOptions());

  if (unexpectedError) {
    return <UnexpectedError />;
  }

  if (expectedError) {
    let title: string;
    let message: string;
    const reason = expectedError.reason;
    switch (reason) {
      case "STORE_DB_ERROR":
        title = "Database error";
        message =
          "Something went wrong trying to fetch your stores from the database. Please try again!";
        break;
      default:
        title = "Unexpected error";
        message = `Something unexpected happened: ${reason satisfies never}. Please try again!`;
        break;
    }
    return (
      <ExpectedError>
        <ExpectedErrorTitle>{title}</ExpectedErrorTitle>
        <ExpectedErrorMessage>{message}</ExpectedErrorMessage>
      </ExpectedError>
    );
  }

  return <StoreList wide={wide} stores={stores} />;
}
