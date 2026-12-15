import { SplitView } from "@/components/custom/split-view";
import {
  ExpectedError,
  ExpectedErrorMessage,
  ExpectedErrorTitle,
} from "@/components/custom/errors/expected-error";
import { UnexpectedError } from "@/components/custom/errors/unexpected-error";
import { MonthSelect } from "@/components/custom/month-select";
import {
  PageHeader,
  PageHeaderTitle,
  PageHeaderDescription,
  PageHeaderActions,
} from "@/components/custom/page-header";
import { SkeletonList } from "@/components/custom/skeletons/skeleton-list";
import { SkeletonCard } from "@/components/custom/skeletons/skeleton-card";
import { Button } from "@/components/ui/button";
import { KpiCard } from "@/features/analytics/components/kpi-card";
import { TransactionList } from "@/features/transactions/components/transaction-list";
import { transactionQueries } from "@/features/transactions/transactions.queries";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useMatch } from "@tanstack/react-router";
import { ArrowLeftRight, Layers, Plus, TrendingUp } from "lucide-react";
import { Suspense } from "react";

export const Route = createFileRoute("/_app/dashboard/transactions")({
  loaderDeps: ({ search: { month, year } }) => ({ month, year }),
  loader: ({ context, deps, location }) => {
    if (location.pathname.endsWith("/new")) return;
    void Promise.all([
      context.queryClient.prefetchQuery(
        transactionQueries.getTransactionKpisOptions(deps.year, deps.month),
      ),
      context.queryClient.prefetchQuery(
        transactionQueries.getTransactionsOptions(deps.year, deps.month),
      ),
    ]);
  },
  component: RouteComponent,
});

function RouteComponent() {
  const detail = useMatch({
    from: "/_app/dashboard/transactions/$id/",
    shouldThrow: false,
  });
  const creating = useMatch({
    from: "/_app/dashboard/transactions/new",
    shouldThrow: false,
  });
  const { year, month } = Route.useSearch();
  return (
    <SplitView
      to="/dashboard/transactions"
      selectedId={detail?.params.id}
      creating={!!creating}
      header={
        <PageHeader>
          <PageHeaderTitle>Transactions</PageHeaderTitle>
          <PageHeaderDescription>
            Track your income and expenses
          </PageHeaderDescription>
          <PageHeaderActions>
            <Button asChild size="sm">
              <Link to="/dashboard/transactions/new">
                <Plus className="size-4" />
                <span className="max-md:sr-only">New transaction</span>
              </Link>
            </Button>
          </PageHeaderActions>
        </PageHeader>
      }
      overviewLabel="Monthly overview"
      overview={<MonthlyStats />}
    >
      {(wide) => (
        <div
          className={
            wide ? "flex h-full flex-col gap-4" : "space-y-6 @container"
          }
        >
          <MonthSelect
            from="/_app/dashboard/transactions"
            to="/dashboard/transactions"
          />
          {!wide && (
            <Suspense
              fallback={
                <div className="grid gap-3 @2xl:grid-cols-3">
                  <SkeletonCard />
                  <SkeletonCard />
                  <SkeletonCard />
                </div>
              }
            >
              <MonthlyStats />
            </Suspense>
          )}
          <Suspense
            key={`${year}:${month}`}
            fallback={<SkeletonList rows={5} />}
          >
            <MonthlyList wide={wide} />
          </Suspense>
        </div>
      )}
    </SplitView>
  );
}

function DatabaseError() {
  return (
    <ExpectedError>
      <ExpectedErrorTitle>Database error</ExpectedErrorTitle>
      <ExpectedErrorMessage>
        Could not load your transactions. Please try again.
      </ExpectedErrorMessage>
    </ExpectedError>
  );
}

function MonthlyList({ wide }: { wide: boolean }) {
  const { year, month } = Route.useSearch();
  const {
    data: [error, transactions],
    error: unexpected,
  } = useSuspenseQuery(transactionQueries.getTransactionsOptions(year, month));
  if (unexpected) return <UnexpectedError />;
  if (error) return <DatabaseError />;
  return <TransactionList wide={wide} transactions={transactions ?? []} />;
}

function MonthlyStats() {
  const { year, month } = Route.useSearch();
  const {
    data: [error, kpis],
    error: unexpected,
  } = useSuspenseQuery(
    transactionQueries.getTransactionKpisOptions(year, month),
  );
  if (unexpected) return <UnexpectedError />;
  if (error) return <DatabaseError />;
  return (
    <div className="grid gap-3 @xl:grid-cols-2 @2xl:grid-cols-3">
      <KpiCard
        title="Transactions"
        value={`${kpis.count}`}
        subtitle="Selected month"
        icon={ArrowLeftRight}
      />
      <KpiCard
        title="Per day"
        value={`${kpis.averagePerDay}`}
        subtitle="Average per day"
        icon={TrendingUp}
      />
      <div className="@xl:col-span-2 @2xl:col-span-1">
        <KpiCard
          title="Items"
          value={`${kpis.averageItemsPerTransaction}`}
          subtitle="Average per transaction"
          icon={Layers}
        />
      </div>
    </div>
  );
}
