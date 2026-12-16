import { SplitView } from "@/components/custom/split-view";
import {
  EmptyState,
  EmptyStateAction,
  EmptyStateMessage,
} from "@/components/custom/empty-state";
import {
  PageHeader,
  PageHeaderDescription,
  PageHeaderTitle,
} from "@/components/custom/page-header";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { LoaderButton } from "@/components/custom/loader.button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { DailyUsageIndicator } from "@/features/receipt-scanning/components/scan-states";
import { receiptScanningQueries } from "@/features/receipt-scanning/receipt-scanning.queries";
import { receiptScanningMutations } from "@/features/receipt-scanning/receipt-scanning.mutations";
import { AwsScanSummary } from "@/features/receipt-scanning/receipt-scanning.models";
import {
  formatReceiptScanStartError,
  RECEIPT_SCAN_FILE_UPLOAD_FAILED_MESSAGE,
  validateReceiptFile,
} from "@/features/receipt-scanning/receipt-scanning.utils";
import { useInfiniteQuery } from "@tanstack/react-query";
import {
  createFileRoute,
  Link,
  useMatch,
  useNavigate,
  useRouter,
} from "@tanstack/react-router";
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  FileImage,
  History,
  Loader2,
  ReceiptText,
  RefreshCcw,
  Sparkles,
  Trash2,
  Upload,
  UploadCloud,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

export const Route = createFileRoute("/_app/dashboard/scans")({
  loader: ({ context }) => {
    void context.queryClient.prefetchInfiniteQuery(
      receiptScanningQueries.historyOptions(),
    );
  },
  component: RouteComponent,
});

function statusLabel(status: AwsScanSummary["status"]) {
  if (status === "upload_pending") return "Upload pending";
  if (status === "processing") return "Processing";
  if (status === "completed") return "Completed";
  return "Failed";
}

function statusBadgeVariant(status: AwsScanSummary["status"]) {
  if (status === "failed") return "destructive" as const;
  if (status === "completed") return "default" as const;
  return "secondary" as const;
}

function modeLabel(mode: AwsScanSummary["mode"]) {
  if (mode === "transaction-replacement") return "Replace transaction";
  if (mode === "shopping-checkout") return "Shopping checkout";
  return "New transaction";
}

function ScanHistorySkeleton() {
  return (
    <div className="space-y-2">
      {Array.from({ length: 4 }).map((_, index) => (
        <div key={index} className="rounded-xl border p-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex min-w-0 flex-1 items-start gap-3">
              <Skeleton className="size-10 shrink-0 rounded-lg" />
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
            <Skeleton className="h-6 w-24 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

function RouteComponent() {
  const inputRef = useRef<HTMLInputElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const router = useRouter();
  const createUpload = receiptScanningMutations.createScanUpload();
  const deleteScan = receiptScanningMutations.deleteScan();
  const [fileError, setFileError] = useState<string | null>(null);
  const selected = useMatch({
    from: "/_app/dashboard/scans/$scanId",
    shouldThrow: false,
  });
  const selectedId = selected?.params.scanId;
  const scansQuery = useInfiniteQuery(receiptScanningQueries.historyOptions());
  const [deleteError, setDeleteError] = useState<{
    scanId: string;
    message: string;
  } | null>(null);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;
    const observer = new IntersectionObserver((entries) => {
      if (
        entries[0]?.isIntersecting &&
        scansQuery.hasNextPage &&
        !scansQuery.isFetchNextPageError &&
        !scansQuery.isFetching
      ) {
        void scansQuery.fetchNextPage({ cancelRefetch: false });
      }
    });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [scansQuery]);

  async function handleFile(file: File) {
    setFileError(null);
    if (usage && usage.remaining <= 0) {
      setFileError(
        "Daily scan limit reached. Try again after the limit resets.",
      );
      return;
    }
    const validationError = validateReceiptFile(file);
    if (validationError) {
      setFileError(validationError);
      return;
    }

    createUpload.mutate(
      {
        fileName: file.name,
        contentType: file.type as
          "image/jpeg" | "image/png" | "application/pdf",
        sizeBytes: file.size,
        mode: "transaction",
      },
      {
        onSuccess: async ([error, data]) => {
          if (error) {
            setFileError(formatReceiptScanStartError(error.message));
            return;
          }
          let upload: Response;
          try {
            upload = await fetch(data.uploadUrl, {
              method: "PUT",
              headers: data.uploadHeaders,
              body: file,
            });
          } catch {
            setFileError(RECEIPT_SCAN_FILE_UPLOAD_FAILED_MESSAGE);
            return;
          }
          if (!upload.ok) {
            setFileError(RECEIPT_SCAN_FILE_UPLOAD_FAILED_MESSAGE);
            return;
          }
          navigate({
            to: "/dashboard/scans/$scanId",
            params: { scanId: data.scanId },
          });
        },
        onError: (error) => setFileError(formatReceiptScanStartError(error)),
      },
    );
  }

  function handleDelete(scanId: string) {
    deleteScan.mutate(scanId, {
      onSuccess: ([error]) => {
        if (error) {
          setDeleteError({ scanId, message: error.message });
          return;
        }
        setDeleteError(null);
        if (
          router.matchRoute(
            { to: "/dashboard/scans/$scanId", params: { scanId } },
            { pending: router.state.status === "pending" },
          )
        ) {
          void navigate({ to: "/dashboard/scans" });
        }
      },
      onError: () =>
        setDeleteError({
          scanId,
          message: "Could not delete scan. Please try again.",
        }),
    });
  }

  const scans = scansQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const usage = scansQuery.data?.pages[0]?.usage;
  const dailyLimitReached = Boolean(usage && usage.remaining <= 0);

  return (
    <SplitView
      to="/dashboard/scans"
      selectedId={selectedId}
      header={
        <PageHeader>
          <PageHeaderTitle>
            <span className="inline-flex items-center gap-2">Receipt Scan</span>
          </PageHeaderTitle>
          <PageHeaderDescription>
            Upload receipt files, track processing, and turn completed scans
            into transactions.
          </PageHeaderDescription>
        </PageHeader>
      }
      overviewLabel="New scan"
      overview={
        <Card className="relative overflow-hidden border-foreground/10 bg-gradient-to-br from-card via-card to-muted/50">
          <div className="pointer-events-none absolute -right-16 -top-16 size-40 rounded-full bg-primary/10 blur-3xl" />
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <UploadCloud className="size-4" /> New scan
            </CardTitle>
            <CardDescription>
              Review the scanned items before saving a transaction.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,application/pdf"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void handleFile(file);
                event.currentTarget.value = "";
              }}
            />
            <div className="rounded-2xl border border-dashed bg-background/60 p-4">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <ReceiptText className="size-5" />
                  </div>
                  <div className="space-y-1">
                    <p className="font-medium">JPEG, PNG, or PDF under 10 MB</p>
                    <p className="text-sm text-muted-foreground">
                      Best results come from flat, well-lit receipts with all
                      totals visible.
                    </p>
                  </div>
                </div>
                <LoaderButton
                  type="button"
                  isLoading={createUpload.isPending}
                  disabled={dailyLimitReached}
                  onClick={() => inputRef.current?.click()}
                >
                  <Upload className="size-3.5" />{" "}
                  {dailyLimitReached ? "Limit reached" : "Choose receipt"}
                </LoaderButton>
              </div>
            </div>
            <DailyUsageIndicator usage={usage} loading={scansQuery.isLoading} />
            {fileError && (
              <p className="text-sm text-destructive">{fileError}</p>
            )}
          </CardContent>
        </Card>
      }
    >
      <Card className="stacked:order-2 split:h-full">
        <CardHeader className="grid-cols-[1fr_auto]">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <History className="size-4" /> Previous scans
            </CardTitle>
            <CardDescription>
              Select a receipt to see its linked transactions.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={scansQuery.isRefetching}
            onClick={() => void scansQuery.refetch()}
          >
            <RefreshCcw
              className={`size-3.5 ${scansQuery.isRefetching ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>
        </CardHeader>
        {deleteError && (
          <div
            role="alert"
            className="flex items-center gap-2 px-6 text-sm text-destructive"
          >
            {deleteError.message}
            <LoaderButton
              variant="outline"
              size="sm"
              isLoading={deleteScan.isPending}
              disabled={deleteScan.isPending}
              onClick={() => handleDelete(deleteError.scanId)}
            >
              Retry
            </LoaderButton>
          </div>
        )}
        <CardContent className="space-y-3 split:min-h-0 split:overflow-y-auto split:overscroll-contain">
          {scansQuery.isError && !scansQuery.isFetchNextPageError ? (
            <p role="alert" className="text-sm text-destructive">
              Could not load scans. Try Refresh.
            </p>
          ) : scansQuery.isLoading ? (
            <ScanHistorySkeleton />
          ) : scans.length === 0 ? (
            <EmptyState icon={FileImage}>
              <EmptyStateMessage>
                No receipt scans yet. Upload your first receipt and this list
                will become your processing queue.
              </EmptyStateMessage>
              <EmptyStateAction>
                <Button
                  disabled={dailyLimitReached}
                  onClick={() => inputRef.current?.click()}
                >
                  {dailyLimitReached ? "Limit reached" : "Upload receipt"}
                </Button>
              </EmptyStateAction>
            </EmptyState>
          ) : (
            <div className="space-y-2">
              {scans.map((scan) => (
                <div
                  key={scan.scanId}
                  className={`flex items-start gap-1 rounded-xl border p-2 transition-colors hover:border-primary/40 hover:bg-muted/40 ${selectedId === scan.scanId ? "border-primary bg-muted" : ""}`}
                >
                  <Link
                    to="/dashboard/scans/$scanId"
                    params={{ scanId: scan.scanId }}
                    data-split-row
                    resetScroll={false}
                    className="min-w-0 flex-1 rounded-lg p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex min-w-0 items-start gap-3">
                        <div className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                          {scan.status === "completed" ? (
                            <CheckCircle2 className="size-4" />
                          ) : scan.status === "processing" ? (
                            <Sparkles className="size-4" />
                          ) : (
                            <Clock3 className="size-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {scan.resultSummary?.store || scan.fileName}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {new Date(scan.createdAt).toLocaleString()} ·{" "}
                            {scan.resultSummary?.itemCount ?? 0} items
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <Badge variant={statusBadgeVariant(scan.status)}>
                          {statusLabel(scan.status)}
                        </Badge>
                        <Badge variant="outline">{modeLabel(scan.mode)}</Badge>
                      </div>
                    </div>
                  </Link>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={
                          deleteScan.isPending &&
                          deleteScan.variables === scan.scanId
                            ? `Deleting scan ${scan.fileName}`
                            : `Delete scan ${scan.fileName}`
                        }
                        disabled={deleteScan.isPending || Boolean(deleteError)}
                      >
                        {deleteScan.isPending &&
                        deleteScan.variables === scan.scanId ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="size-3.5" />
                        )}
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogMedia className="bg-destructive/10 text-destructive">
                          <AlertTriangle className="size-5" />
                        </AlertDialogMedia>
                        <AlertDialogTitle>Delete this scan?</AlertDialogTitle>
                        <AlertDialogDescription>
                          This removes the receipt from scan history and all
                          linked transactions. The transactions themselves will
                          stay.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Keep scan</AlertDialogCancel>
                        <AlertDialogAction
                          variant="destructive"
                          onClick={() => handleDelete(scan.scanId)}
                        >
                          Delete scan
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              ))}
              {scansQuery.isFetchNextPageError && (
                <Button
                  variant="outline"
                  onClick={() =>
                    void scansQuery.fetchNextPage({ cancelRefetch: false })
                  }
                >
                  Retry loading more scans
                </Button>
              )}
              <div ref={sentinelRef} className="h-8" />
              {scansQuery.isFetchingNextPage && (
                <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" /> Loading more scans
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </SplitView>
  );
}
