import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { transactionQueries } from "@/features/transactions/transactions.queries";
import { formatAmount } from "@/utils/format";
import {
  QueryErrorResetBoundary,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { CatchBoundary, Link } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";
import { Suspense, useState, type ReactNode } from "react";
import { receiptScanningQueries } from "../receipt-scanning.queries";

function Retry({
  message,
  onRetry,
  pending,
}: {
  message: string;
  onRetry: () => void;
  pending?: boolean;
}) {
  return (
    <div role="alert" className="flex items-center gap-3 text-sm">
      {message}
      <Button
        type="button"
        variant="outline"
        disabled={pending}
        onClick={onRetry}
      >
        Retry
      </Button>
    </div>
  );
}

function ScanPanel({
  scanId,
  message,
  fallback,
  children,
}: {
  scanId: string;
  message: string;
  fallback: ReactNode;
  children: ReactNode;
}) {
  return (
    <QueryErrorResetBoundary>
      {({ reset }) => (
        <CatchBoundary
          getResetKey={() => scanId}
          errorComponent={({ reset: retry }) => (
            <Retry
              message={message}
              onRetry={() => {
                reset();
                retry();
              }}
            />
          )}
        >
          <Suspense fallback={fallback}>{children}</Suspense>
        </CatchBoundary>
      )}
    </QueryErrorResetBoundary>
  );
}

const transactionError = "Could not load linked transactions.";
const previewError = "Could not load the receipt preview.";

export function LinkedTransactions({ scanId }: { scanId: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Linked transactions</CardTitle>
      </CardHeader>
      <CardContent>
        <ScanPanel
          scanId={scanId}
          message={transactionError}
          fallback={<Skeleton className="h-14 w-full" />}
        >
          <TransactionList scanId={scanId} />
        </ScanPanel>
      </CardContent>
    </Card>
  );
}

function TransactionList({ scanId }: { scanId: string }) {
  const query = useSuspenseQuery(
    transactionQueries.getByReceiptOptions(scanId),
  );
  const transactions = query.data[1];
  if (query.error || !transactions)
    return (
      <Retry
        message={transactionError}
        pending={query.isFetching}
        onRetry={() => void query.refetch()}
      />
    );
  return transactions.length === 0 ? (
    <p className="text-sm text-muted-foreground">
      No transactions linked to this receipt.
    </p>
  ) : (
    <ul className="divide-y">
      {transactions.map((transaction) => (
        <li key={transaction.id}>
          <Link
            to="/dashboard/transactions/$id"
            params={{ id: transaction.id }}
            className="-mx-2 flex items-center justify-between gap-3 rounded-lg p-2 text-sm hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="min-w-0">
              <span className="block truncate font-medium">
                {transaction.store || transaction.description || "Transaction"}
              </span>
              <span className="block truncate text-xs text-muted-foreground">
                {new Date(transaction.date).toLocaleDateString()}
                {transaction.store && transaction.description
                  ? ` · ${transaction.description}`
                  : ""}
              </span>
            </span>
            <span className="shrink-0 font-medium tabular-nums">
              {formatAmount(transaction.totalPrice)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function ReceiptPreview({ scanId }: { scanId: string }) {
  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle className="text-base">Original receipt</CardTitle>
        <Button asChild variant="outline" size="sm">
          <a
            href={`/api/scans/${encodeURIComponent(scanId)}/file`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink /> Open original
          </a>
        </Button>
      </CardHeader>
      <CardContent>
        <ScanPanel
          scanId={scanId}
          message={previewError}
          fallback={<Skeleton className="h-96 w-full" />}
        >
          <PreviewFile key={scanId} scanId={scanId} />
        </ScanPanel>
      </CardContent>
    </Card>
  );
}

function PreviewFile({ scanId }: { scanId: string }) {
  const query = useSuspenseQuery(receiptScanningQueries.fileOptions(scanId));
  const file = query.data[1];
  const [failed, setFailed] = useState(false);
  if (query.error || !file || failed) {
    return (
      <Retry
        message={previewError}
        pending={query.isFetching}
        onRetry={async () => {
          await query.refetch();
          setFailed(false);
        }}
      />
    );
  }
  return file.contentType === "application/pdf" ? (
    <iframe
      title="Receipt PDF"
      src={file.url}
      className="h-[70vh] w-full rounded-lg"
    />
  ) : (
    <img
      src={file.url}
      alt="Original receipt"
      onError={() => setFailed(true)}
      className="mx-auto max-w-full rounded-lg"
    />
  );
}
