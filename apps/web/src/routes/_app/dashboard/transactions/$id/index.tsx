import {
  ExpectedError,
  ExpectedErrorMessage,
  ExpectedErrorTitle,
} from "@/components/custom/errors/expected-error";
import { UnexpectedError } from "@/components/custom/errors/unexpected-error";
import {
  PageHeader,
  PageHeaderBackButton,
  PageHeaderTitle,
  PageHeaderDescription,
  PageHeaderActions,
} from "@/components/custom/page-header";
import { SkeletonForm } from "@/components/custom/skeletons/skeleton-form";
import { KpiCard } from "@/features/analytics/components/kpi-card";
import { ApplyShortcutDialog } from "@/features/shortcuts/components/apply-shortcut.dialog";
import { shortcutQueries } from "@/features/shortcuts/shortcuts.queries";
import { productQueries } from "@/features/products/products.queries";
import { DeleteTransactionDialog } from "@/features/transactions/components/delete-transaction.alert";
import { TransactionDraftWorkspace } from "@/features/transactions/components/transaction-draft-workspace";
import { tagsQueries } from "@/features/tags/tags.queries";
import { transactionQueries } from "@/features/transactions/transactions.queries";
import { formatAmount } from "@/utils/format";
import { toCapitalized } from "@/utils/typography";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Braces,
  Calendar,
  CircleDollarSign,
  Package,
  Trash,
  TriangleAlert,
  X,
  Zap,
} from "lucide-react";
import { SplitWide } from "@/components/custom/split-view";
import { Suspense, useContext, useRef, useState } from "react";
import { toast } from "sonner";
import { transactionMutations } from "@/features/transactions/transactions.mutations";
import { transactionUtils } from "@/features/transactions/transactions.utils";
import { RestoreTransactionDTO } from "@/features/transactions/transactions.dtos";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export const Route = createFileRoute("/_app/dashboard/transactions/$id/")({
  loader: ({ context, params }) => {
    void Promise.all([
      context.queryClient.prefetchQuery(
        transactionQueries.getTransactionOptions(params.id),
      ),
      context.queryClient.prefetchQuery(tagsQueries.getTagsOptions()),
      context.queryClient.prefetchQuery(productQueries.getProductsOptions()),
      context.queryClient.prefetchQuery(shortcutQueries.getShortcutsOptions()),
    ]);
  },
  component: RouteComponent,
});

function RouteComponent() {
  const { id } = Route.useParams();

  const wide = useContext(SplitWide);
  return (
    <div
      className={
        wide ? "space-y-6 @container" : "mx-auto max-w-4xl space-y-6 @container"
      }
    >
      <PageHeader>
        {!wide && <PageHeaderBackButton />}
        <PageHeaderTitle>
          {wide ? (
            <Suspense fallback={<Skeleton className="h-8 w-44" />}>
              <TransactionTitle />
            </Suspense>
          ) : (
            "Transaction Details"
          )}
        </PageHeaderTitle>
        {!wide && (
          <PageHeaderDescription>
            View and edit the transaction
          </PageHeaderDescription>
        )}
        <PageHeaderActions>
          <Suspense fallback={<Skeleton className="h-8 w-9 rounded-md" />}>
            <ApplyShortcutAction />
          </Suspense>
          <DeleteTransactionDialog transactionId={id}>
            <Trash className="size-4" />
            <span className="@max-lg:sr-only">Delete</span>
          </DeleteTransactionDialog>
          {wide && (
            <Button asChild variant="ghost" size="icon">
              <Link
                to="/dashboard/transactions"
                search={true}
                resetScroll={false}
                aria-label="Close transaction details"
              >
                <X />
              </Link>
            </Button>
          )}
        </PageHeaderActions>
      </PageHeader>
      <Suspense fallback={<SkeletonForm fields={4} />}>
        <TransactionDetails />
      </Suspense>
    </div>
  );
}

function TransactionTitle() {
  const { id } = Route.useParams();
  const {
    data: [, transaction],
  } = useSuspenseQuery(transactionQueries.getTransactionOptions(id));
  return (
    <span className="block truncate">
      {transaction?.store || "Transaction"}
    </span>
  );
}

function ApplyShortcutAction() {
  const { id } = Route.useParams();
  const {
    data: [error, transaction],
  } = useSuspenseQuery(transactionQueries.getTransactionOptions(id));
  const [open, setOpen] = useState(false);
  const restoreMutation = transactionMutations.restoreTransaction();
  // The transaction as it was before the shortcut, for Undo
  const previous = useRef<RestoreTransactionDTO | null>(null);

  // The details below already explain why the transaction could not load
  if (error) return null;

  function undo() {
    const snapshot = previous.current;
    if (!snapshot) return;
    restoreMutation
      .mutateAsync(snapshot)
      .then(([restoreError]) => {
        if (restoreError) {
          toast.error(
            restoreError.reason === "TRANSACTION_NOT_FOUND"
              ? "This transaction no longer exists."
              : "Could not undo the shortcut. Please try again.",
          );
          return;
        }
        toast.success("Shortcut undone");
      })
      // Unexpected errors are toasted by the mutation
      .catch(() => {});
  }

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => {
          previous.current =
            transactionUtils.toRestoreTransactionDTO(transaction);
          setOpen(true);
        }}
      >
        <Zap className="size-4" />
        <span className="@max-lg:sr-only">Apply shortcut</span>
      </Button>
      {open ? (
        <ApplyShortcutDialog
          transaction={transaction}
          open={open}
          onOpenChange={setOpen}
          successAction={{ label: "Undo", onClick: undo }}
        />
      ) : null}
    </>
  );
}

function TransactionDetails() {
  const { id } = Route.useParams();
  const {
    data: [expectedError, transaction],
    error: unexpectedError,
  } = useSuspenseQuery(transactionQueries.getTransactionOptions(id));
  const {
    data: [expectedTagsError, tags],
    error: unexpectedTagsError,
  } = useSuspenseQuery(tagsQueries.getTagsOptions());
  const {
    data: [expectedProductsError, products],
    error: unexpectedProductsError,
  } = useSuspenseQuery(productQueries.getProductsOptions());

  if (unexpectedError || unexpectedTagsError || unexpectedProductsError) {
    return <UnexpectedError />;
  }

  if (expectedError) {
    let title: string;
    let message: string;

    const reason = expectedError.reason;
    switch (reason) {
      case "TRANSACTION_NOT_FOUND":
        title = "Transaction not found";
        message = `Transaction not found. Make sure the URL is correct with the correct transaction ID`;
        break;
      case "TRANSACTION_UNAUTHORIZED":
        title = "Unauthorized";
        message = "You do not have permission to view this transaction!";
        break;
      case "UNEXPECTED_DB_ERROR":
        title = "Database error";
        message =
          "Something went wrong trying to fetch the transaction from the database. Please try again!";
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

  if (expectedTagsError) {
    let title: string;
    let message: string;

    const reason = expectedTagsError.reason;
    switch (reason) {
      case "UNEXPECTED_DB_ERROR":
        title = "Database error";
        message =
          "Something went wrong trying to fetch tags from the database. Please try again!";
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

  if (expectedProductsError) {
    let title: string;
    let message: string;

    const reason = expectedProductsError.reason;
    switch (reason) {
      case "UNEXPECTED_DB_ERROR":
        title = "Database error";
        message =
          "Something went wrong trying to fetch your products from the database. Please try again!";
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

  const date = transaction.date.toLocaleString("en-UK", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const total = formatAmount(transaction.totalPrice);
  const itemCount = transaction.entries.length;
  const source = toCapitalized(transaction.source);

  return (
    <div className="space-y-6 @container">
      <div className="rounded-xl border bg-card px-4 py-3 @xl:hidden">
        <p className="text-xl font-semibold tracking-tight tabular-nums">
          <span className="sr-only">Total: </span>
          {total} <span className="text-sm font-medium">NOK</span>
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {date} · {itemCount} {itemCount === 1 ? "item" : "items"} · {source}
        </p>
      </div>
      <div className="hidden gap-3 @xl:grid @xl:grid-cols-2 @2xl:grid-cols-4">
        <KpiCard
          title="Date"
          value={date}
          subtitle="Transaction date"
          icon={Calendar}
        />
        <KpiCard
          title="Total"
          value={total}
          subtitle="Total amount"
          icon={CircleDollarSign}
        />
        <KpiCard
          title="Items"
          value={`${itemCount}`}
          subtitle="Number of items"
          icon={Package}
        />
        <KpiCard
          title="Source"
          value={source}
          subtitle="How it was created"
          icon={Braces}
        />
      </div>

      {transaction.needsReview ? (
        <Alert className="border-yellow-500/40 bg-yellow-500/10">
          <TriangleAlert />
          <AlertTitle>Needs Review</AlertTitle>
          <AlertDescription>
            This transaction was automatically created. Apply a shortcut, or
            review and edit the items below to confirm it.
          </AlertDescription>
        </Alert>
      ) : null}

      <TransactionDraftWorkspace
        kind="edit"
        products={products}
        tags={tags || []}
        transaction={transaction}
      />
    </div>
  );
}
