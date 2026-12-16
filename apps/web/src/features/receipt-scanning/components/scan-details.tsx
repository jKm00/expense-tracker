import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { transactionQueries } from "@/features/transactions/transactions.queries";
import { formatAmount } from "@/utils/format";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";
import { useState } from "react";
import { receiptScanningQueries } from "../receipt-scanning.queries";

export function LinkedTransactions({ scanId }: { scanId: string }) {
  const query = useQuery(transactionQueries.getByReceiptOptions(scanId));
  const transactions = query.data?.[1];
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Linked transactions</CardTitle>
      </CardHeader>
      <CardContent>
        {query.isLoading ? (
          <Skeleton className="h-14 w-full" />
        ) : query.error || !transactions ? (
          <div role="alert">
            Could not load linked transactions.
            <Button
              variant="outline"
              disabled={query.isFetching}
              onClick={() => void query.refetch()}
            >
              Retry
            </Button>
          </div>
        ) : transactions.length === 0 ? (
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
                      {transaction.store ||
                        transaction.description ||
                        "Transaction"}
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
        )}
      </CardContent>
    </Card>
  );
}

export function ReceiptPreview({ scanId }: { scanId: string }) {
  const query = useQuery(receiptScanningQueries.fileOptions(scanId));
  const file = query.data?.[1];
  const [failed, setFailed] = useState(false);
  if (query.isLoading) return <Skeleton className="h-96 w-full" />;
  if (query.error || !file || failed) {
    return (
      <div role="alert" className="flex items-center gap-3 text-sm">
        Could not load the receipt preview.
        <Button
          variant="outline"
          disabled={query.isFetching}
          onClick={async () => {
            await query.refetch();
            setFailed(false);
          }}
        >
          Retry
        </Button>
      </div>
    );
  }
  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle className="text-base">Original receipt</CardTitle>
        <Button asChild variant="outline" size="sm">
          <a href={file.url} target="_blank" rel="noopener noreferrer">
            <ExternalLink /> Open original
          </a>
        </Button>
      </CardHeader>
      <CardContent>
        {file.contentType === "application/pdf" ? (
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
        )}
      </CardContent>
    </Card>
  );
}
