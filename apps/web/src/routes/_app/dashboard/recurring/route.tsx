import { SplitView } from "@/components/custom/split-view";
import {
  ExpectedError,
  ExpectedErrorMessage,
  ExpectedErrorTitle,
} from "@/components/custom/errors/expected-error";
import { UnexpectedError } from "@/components/custom/errors/unexpected-error";
import {
  EmptyState,
  EmptyStateAction,
  EmptyStateMessage,
} from "@/components/custom/empty-state";
import {
  PageHeader,
  PageHeaderTitle,
  PageHeaderDescription,
  PageHeaderActions,
} from "@/components/custom/page-header";
import { KpiCard, KpiSummary } from "@/features/analytics/components/kpi-card";
import { SkeletonList } from "@/components/custom/skeletons/skeleton-list";

import { Button } from "@/components/ui/button";
import {
  RecurringList,
  RecurringListEmpty,
  RecurringListTitle,
} from "@/features/recurring/components/recurring-list";
import { RecurringWithProduct } from "@/features/recurring/recurring.models";
import { recurringQueries } from "@/features/recurring/recurring.queries";
import { useSuspenseQuery } from "@tanstack/react-query";
import { calculateFixedTotalsFromRecurrings } from "@/features/analytics/analytics.calculations";
import { formatAmount } from "@/utils/format";
import { createFileRoute, Link, useMatch } from "@tanstack/react-router";
import { Repeat, Plus, Play } from "lucide-react";
import { Suspense, useMemo, useState } from "react";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_app/dashboard/recurring")({
  loader: ({ context, location }) => {
    if (location.pathname.endsWith("/new")) return;
    void context.queryClient.prefetchQuery(
      recurringQueries.getRecurringsOptions(),
    );
  },
  component: RouteComponent,
});

function RouteComponent() {
  const detail = useMatch({
    from: "/_app/dashboard/recurring/$id/",
    shouldThrow: false,
  });
  const creating = useMatch({
    from: "/_app/dashboard/recurring/new",
    shouldThrow: false,
  });
  return (
    <SplitView
      to="/dashboard/recurring"
      selectedId={detail?.params.id}
      creating={!!creating}
      header={
        <PageHeader>
          <PageHeaderTitle>Recurring</PageHeaderTitle>
          <PageHeaderDescription>
            Track recurring expenses and subscriptions
          </PageHeaderDescription>
          <PageHeaderActions>
            <Button asChild size="sm" variant="outline">
              <Link to="/dashboard/recurring/new">
                <Plus className="size-4" />
                <span className="max-md:sr-only">New recurring</span>
              </Link>
            </Button>
          </PageHeaderActions>
        </PageHeader>
      }
      overviewLabel="Recurring overview"
      overview={<Overview />}
    >
      <Suspense fallback={<SkeletonList rows={6} />}>
        <RecurringContent />
      </Suspense>
    </SplitView>
  );
}

function RecurringContent() {
  const [search, setSearch] = useState("");

  const {
    data: [expectedError, items],
    error: unexpectedError,
  } = useSuspenseQuery(recurringQueries.getRecurringsOptions());

  const sortedItems = useMemo(() => {
    if (!items) return [];
    return [...items].sort((a, b) => Number(b.price) - Number(a.price));
  }, [items]);

  const { activeItems, pausedItems } = useMemo(() => {
    if (!sortedItems) return { activeItems: [], pausedItems: [] };

    const activeItems: RecurringWithProduct[] = [];
    const pausedItems: RecurringWithProduct[] = [];

    sortedItems.forEach((item) => {
      if (item.isActive) {
        activeItems.push(item);
      } else {
        pausedItems.push(item);
      }
    });

    return { activeItems, pausedItems };
  }, [sortedItems]);

  const filteredActiveItems = useMemo(() => {
    return activeItems.filter((i) =>
      i.products?.name.toLowerCase().includes(search.toLowerCase()),
    );
  }, [activeItems, search]);

  const filteredPausedItems = useMemo(() => {
    return pausedItems.filter((i) =>
      i.products?.name.toLowerCase().includes(search.toLowerCase()),
    );
  }, [pausedItems, search]);

  if (unexpectedError) {
    return <UnexpectedError />;
  }

  if (expectedError) {
    let title: string;
    let message: string;

    const reason = expectedError.reason;
    switch (reason) {
      case "RECURRING_DB_ERROR":
        title = "Database error";
        message =
          "Something went wrong trying to fetch your recurring transactions. Please try again!";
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

  return (
    <div className="min-w-0 stacked:order-2 stacked:space-y-6 split:flex split:h-full split:flex-col split:gap-4">
      <Input
        aria-label="Search recurring entries"
        placeholder="Search..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      {items.length === 0 && !search ? (
        <EmptyState icon={Repeat}>
          <EmptyStateMessage>
            You do not have any recurring entries yet. Add one to keep fixed
            income and expenses on track.
          </EmptyStateMessage>
          <EmptyStateAction>
            <Button asChild size="sm" variant="outline">
              <Link to="/dashboard/recurring/new">
                <Plus className="size-4" />
                Create recurring entry
              </Link>
            </Button>
          </EmptyStateAction>
        </EmptyState>
      ) : (
        <div key={search} className="stacked:space-y-6 split:list-panel">
          <RecurringList items={filteredActiveItems}>
            <RecurringListTitle>Active</RecurringListTitle>
            <RecurringListEmpty>
              {search
                ? "No active recurring entries match your search"
                : pausedItems.length > 0
                  ? "No active recurring entries right now. Everything is currently paused."
                  : "No active recurring entries yet"}
            </RecurringListEmpty>
          </RecurringList>
          <RecurringList items={filteredPausedItems}>
            <RecurringListTitle>Paused</RecurringListTitle>
            <RecurringListEmpty>
              {search
                ? "No paused recurring entries match your search"
                : "No paused recurring entries. Nice and tidy."}
            </RecurringListEmpty>
          </RecurringList>
        </div>
      )}
    </div>
  );
}

function Overview() {
  const {
    data: [error, items],
    error: unexpected,
  } = useSuspenseQuery(recurringQueries.getRecurringsOptions());
  if (error || unexpected) return <UnexpectedError />;
  return <RecurringStats items={items} />;
}
function RecurringStats({ items }: { items: RecurringWithProduct[] }) {
  const fixedTotals = calculateFixedTotalsFromRecurrings(items);
  const income = formatAmount(fixedTotals.fixedIncome);
  const spend = formatAmount(fixedTotals.fixedExpenses);
  const activeCount = items.filter((item) => item.isActive).length;
  return (
    <>
      <KpiSummary headline={`${activeCount} of ${items.length} active`}>
        Monthly income: {income} NOK · Monthly spend: {spend} NOK
      </KpiSummary>
      <div className="hidden gap-3 @xl:grid @xl:grid-cols-2 @3xl:grid-cols-4">
        <KpiCard
          title="Recurring income"
          value={income}
          subtitle="Monthly (active)"
          icon={Repeat}
          color="income"
        />

        <KpiCard
          title="Recurring spend"
          value={spend}
          subtitle="Monthly (active)"
          icon={Repeat}
          color="expense"
        />

        <KpiCard
          title="Total"
          value={`${items.length}`}
          subtitle="All recurring"
          icon={Repeat}
        />

        <KpiCard
          title="Active"
          value={`${activeCount}`}
          subtitle="Currently running"
          icon={Play}
        />
      </div>
    </>
  );
}
