import { fromNoonUTC } from "@/utils/date";
import {
  ExpectedError,
  ExpectedErrorMessage,
  ExpectedErrorTitle,
} from "@/components/custom/errors/expected-error";
import { UnexpectedError } from "@/components/custom/errors/unexpected-error";
import {
  PageHeader,
  PageHeaderActions,
  PageHeaderBackButton,
  PageHeaderDescription,
  PageHeaderTitle,
} from "@/components/custom/page-header";
import { SkeletonForm } from "@/components/custom/skeletons/skeleton-form";
import { KpiCard } from "@/features/analytics/components/kpi-card";
import { productQueries } from "@/features/products/products.queries";
import { DeleteRecurringDialog } from "@/features/recurring/components/delete-recurring.dialog";
import { EditRecurringForm } from "@/features/recurring/components/edit-recurring.form";
import { recurringQueries } from "@/features/recurring/recurring.queries";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Calendar, Repeat, ToggleLeft, Trash, X } from "lucide-react";
import { Suspense } from "react";

export const Route = createFileRoute("/_app/dashboard/recurring/$id/")({
  loader: ({ context, params }) => {
    void Promise.all([
      context.queryClient.prefetchQuery(
        recurringQueries.getRecurringOptions(params.id),
      ),
      context.queryClient.prefetchQuery(productQueries.getProductsOptions()),
    ]);
  },
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <Suspense fallback={<SkeletonForm fields={5} />}>
      {" "}
      <RecurringDetails />{" "}
    </Suspense>
  );
}

function RecurringDetails() {
  const { id } = Route.useParams();
  const {
    data: [expectedError, recurring],
    error: unexpectedError,
  } = useSuspenseQuery(recurringQueries.getRecurringOptions(id));

  if (unexpectedError) {
    return <UnexpectedError />;
  }

  if (expectedError) {
    let title: string;
    let message: string;

    const reason = expectedError.reason;
    switch (reason) {
      case "RECURRING_NOT_FOUND":
        title = "Not found";
        message =
          "Recurring transaction not found. Make sure the URL is correct.";
        break;
      case "RECURRING_UNAUTHORIZED":
        title = "Unauthorized";
        message =
          "You do not have permission to view this recurring transaction!";
        break;
      case "RECURRING_DB_ERROR":
        title = "Database error";
        message = "Something went wrong. Please try again!";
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

  const start = fromNoonUTC(recurring.start);
  const end = recurring.end && fromNoonUTC(recurring.end);
  const occurrencesSoFar = getOccurrencesSoFar(
    start,
    end,
    recurring.interval,
  );
  const nextOccurrence = recurring.isActive
    ? getNextOccurrence(start, end, recurring.interval)
    : null;

  const nextRun =
    nextOccurrence?.toLocaleDateString("en-GB", { dateStyle: "medium" }) ??
    "No upcoming run";
  return (
    <div className="space-y-6 @container">
      {" "}
      <PageHeader>
        <PageHeaderBackButton />
        <PageHeaderTitle>
          <span className="stacked:hidden">
            {recurring.products?.name ?? "Recurring entry"}
          </span>
          <span className="split:hidden">Recurring Details</span>
        </PageHeaderTitle>
        <PageHeaderDescription>
          <span className="split:hidden">
            View and edit this recurring item
          </span>
        </PageHeaderDescription>
        <PageHeaderActions>
          <DeleteRecurringDialog recurringId={id}>
            <Trash className="size-4" />
            <span className="@max-lg:sr-only">Delete</span>
          </DeleteRecurringDialog>
          <Button
            asChild
            size="icon"
            variant="ghost"
            className="stacked:hidden"
          >
            <Link
              to="/dashboard/recurring"
              resetScroll={false}
              aria-label="Close recurring details"
            >
              <X />
            </Link>
          </Button>
        </PageHeaderActions>
      </PageHeader>
      <div className="rounded-xl border bg-card px-4 py-3 @xl:hidden">
        <p className="font-semibold">{recurring.products?.name}</p>
        <p className="text-sm text-muted-foreground">
          {recurring.isActive ? "Active" : "Paused"} ·{" "}
          {nextOccurrence ? `Next ${nextRun}` : nextRun} · {occurrencesSoFar}{" "}
          {occurrencesSoFar === 1 ? "run" : "runs"}
        </p>
      </div>
      <div className="hidden gap-3 @xl:grid @xl:grid-cols-3">
        {" "}
        <KpiCard
          title="Status"
          value={recurring.isActive ? "Active" : "Paused"}
          subtitle="Current state"
          icon={ToggleLeft}
        />
        <KpiCard
          title="Next run"
          value={nextRun}
          subtitle={
            nextOccurrence
              ? "Next scheduled occurrence"
              : "Already ended or paused"
          }
          icon={Calendar}
        />
        <KpiCard
          title="Count"
          value={`${occurrencesSoFar}`}
          subtitle="Scheduled occurrences"
          icon={Repeat}
        />
      </div>
      <EditRecurringForm recurring={recurring} />
    </div>
  );
}

function getOccurrencesSoFar(
  start: Date,
  end: Date | null,
  interval: "weekly" | "monthly" | "yearly",
) {
  const now = new Date();
  const effectiveEnd = end && end < now ? end : now;

  if (start > effectiveEnd) {
    return 0;
  }

  let cursor = new Date(start);
  let occurrences = 0;

  while (cursor <= effectiveEnd) {
    occurrences += 1;
    cursor = advanceDate(cursor, interval);
  }

  return occurrences;
}

function getNextOccurrence(
  start: Date,
  end: Date | null,
  interval: "weekly" | "monthly" | "yearly",
) {
  const now = new Date();

  if (end && end < now) {
    return null;
  }

  let cursor = new Date(start);

  while (cursor < now) {
    cursor = advanceDate(cursor, interval);
  }

  if (end && cursor > end) {
    return null;
  }

  return cursor;
}

function advanceDate(date: Date, interval: "weekly" | "monthly" | "yearly") {
  const next = new Date(date);

  switch (interval) {
    case "weekly":
      next.setDate(next.getDate() + 7);
      break;
    case "monthly":
      next.setMonth(next.getMonth() + 1);
      break;
    case "yearly":
      next.setFullYear(next.getFullYear() + 1);
      break;
  }

  return next;
}
