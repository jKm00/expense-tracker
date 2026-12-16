import {
  PageHeader,
  PageHeaderBackButton,
  PageHeaderActions,
  PageHeaderTitle,
} from "@/components/custom/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ScanErrorState } from "@/features/receipt-scanning/components/scan-states";
import { transactionQueries } from "@/features/transactions/transactions.queries";
import { receiptScanningQueries } from "@/features/receipt-scanning/receipt-scanning.queries";
import { formatAmount } from "@/utils/format";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { FileImage, Loader2, ReceiptText, X } from "lucide-react";
import {
  LinkedTransactions,
  ReceiptPreview,
} from "@/features/receipt-scanning/components/scan-details";

export const Route = createFileRoute("/_app/dashboard/scans/$scanId")({
  loader: ({ context, params }) => {
    void context.queryClient.prefetchQuery(
      receiptScanningQueries.getScanOptions(params.scanId),
    );
    void context.queryClient.prefetchQuery(
      transactionQueries.getByReceiptOptions(params.scanId),
    );
  },
  component: RouteComponent,
});

function RouteComponent() {
  const { scanId } = Route.useParams();
  const navigate = useNavigate();
  const scanQuery = useQuery({
    ...receiptScanningQueries.getScanOptions(scanId),
    refetchInterval: (query) => {
      const data = query.state.data?.[1];
      return data?.status === "upload_pending" || data?.status === "processing"
        ? 2000
        : false;
    },
  });
  const scan = scanQuery.data?.[1];
  const scanError = scanQuery.data?.[0];

  return (
    <div className="min-w-0 space-y-6">
      <PageHeader>
        <PageHeaderBackButton />
        <PageHeaderTitle>
          <span className="block truncate">
            {scan?.resultSummary?.store || scan?.fileName || "Receipt details"}
          </span>
        </PageHeaderTitle>
        <PageHeaderActions>
          <Button
            asChild
            variant="ghost"
            size="icon"
            className="stacked:hidden"
          >
            <Link
              to="/dashboard/scans"
              resetScroll={false}
              aria-label="Close receipt details"
            >
              <X />
            </Link>
          </Button>
        </PageHeaderActions>
      </PageHeader>

      {scanQuery.isLoading ? (
        <ScanHistoryLoadingState />
      ) : scanQuery.error || scanError || !scan ? (
        <ScanErrorState
          title={
            scanQuery.error || scanError
              ? "Could not load this scan"
              : "Scan not found"
          }
          message={
            scanQuery.error || scanError
              ? "Try loading this scan again."
              : "The scan may have been deleted or belongs to another user."
          }
          onRetry={() => void scanQuery.refetch()}
          onBack={() => navigate({ to: "/dashboard/scans" })}
        />
      ) : scan.status === "failed" ? (
        <ScanErrorState
          title="Scan failed"
          message={
            scan.failureMessage ??
            "The receipt could not be processed. Try a clearer photo or upload the receipt as a PDF."
          }
          onBack={() => navigate({ to: "/dashboard/scans" })}
        />
      ) : scan.status !== "completed" ? (
        <ScanHistoryPendingState
          status={scan.status}
          onRefresh={() => void scanQuery.refetch()}
        />
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ReceiptText className="size-4" /> Completed scan
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border p-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Store
                  </p>
                  <p className="truncate text-sm font-medium">
                    {scan.resultSummary?.store || "Unknown"}
                  </p>
                </div>
                <div className="rounded-xl border p-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Items
                  </p>
                  <p className="text-sm font-medium">
                    {scan.resultSummary?.itemCount ?? 0}
                  </p>
                </div>
                <div className="rounded-xl border p-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Total
                  </p>
                  <p className="text-sm font-medium">
                    {scan.resultSummary?.total
                      ? formatAmount(scan.resultSummary.total)
                      : "Unknown"}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary">
                  {scan.mode === "shopping-checkout"
                    ? "Shopping checkout"
                    : scan.mode === "transaction-replacement"
                      ? "Replace transaction"
                      : "New transaction"}
                </Badge>
                <Badge variant="outline">
                  {new Date(scan.createdAt).toLocaleString()}
                </Badge>
              </div>
            </CardContent>
            <CardFooter>
              <Button asChild>
                <Link to="/dashboard/transactions/new" search={{ scanId }}>
                  <FileImage className="size-3.5" /> Create transaction
                </Link>
              </Button>
            </CardFooter>
          </Card>
          <LinkedTransactions scanId={scanId} />
          <ReceiptPreview scanId={scanId} />
        </>
      )}
    </div>
  );
}

function ScanHistoryLoadingState() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <ReceiptText className="size-4" /> Loading scan
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <Skeleton className="h-20 rounded-xl" />
          <Skeleton className="h-20 rounded-xl" />
          <Skeleton className="h-20 rounded-xl" />
        </div>
        <Skeleton className="h-4 w-2/3" />
      </CardContent>
    </Card>
  );
}

function ScanHistoryPendingState({
  status,
  onRefresh,
}: {
  status: "upload_pending" | "processing";
  onRefresh: () => void;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Loader2 className="size-4 animate-spin" /> Scan still processing
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <Badge variant="secondary">
          {status === "upload_pending" ? "Upload pending" : "Processing"}
        </Badge>
        <p className="text-sm text-muted-foreground">
          This scan has not finished yet. History usually opens after processing
          is complete, but you can refresh if you arrived early.
        </p>
        <Button type="button" variant="outline" onClick={onRefresh}>
          Refresh status
        </Button>
      </CardContent>
    </Card>
  );
}
