import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import type { QueryResolver } from "@/lib/tanstack-query/query-resolvers";
import { receiptScanningController } from "./receipt-scanning.controller";

export const RECEIPT_SCANNING_QUERY_KEY = "receipt-scanning";

function listScansOptions(cursor?: string) {
  return queryOptions({
    queryKey: [RECEIPT_SCANNING_QUERY_KEY, "list", cursor ?? null],
    queryFn: () => receiptScanningController.listScans({ data: { cursor, limit: 20 } }),
  });
}

function getScanOptions(scanId: string) {
  return queryOptions({
    queryKey: [RECEIPT_SCANNING_QUERY_KEY, "scan", scanId],
    queryFn: () => receiptScanningController.getScan({ data: { scanId } }),
  });
}

function matchScanOptions(scanId: string) {
  return queryOptions({
    queryKey: [RECEIPT_SCANNING_QUERY_KEY, "match", scanId],
    queryFn: () => receiptScanningController.matchScan({ data: { scanId } }),
  });
}

export function shouldPollScan(scan: { status: string; updatedAt: string }) {
  return (scan.status === "processing" || scan.status === "upload_pending") &&
    Date.now() - Date.parse(scan.updatedAt) < 15 * 60_000;
}

function historyOptions() {
  return infiniteQueryOptions({
    queryKey: [RECEIPT_SCANNING_QUERY_KEY, "history"],
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) => {
      const [error, data] = await receiptScanningController.listScans({
        data: { cursor: pageParam, limit: 20 },
      });
      if (error) throw new Error(error.message);
      return data;
    },
    refetchInterval: (query) =>
      query.state.data?.pages.some((page) => page.items.some(shouldPollScan)) ? 5000 : false,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });
}

function fileOptions(scanId: string) {
  return queryOptions({
    queryKey: [RECEIPT_SCANNING_QUERY_KEY, "file", scanId],
    queryFn: () => receiptScanningController.getScanFile({ data: { scanId } }),
    gcTime: 0,
    staleTime: 0,
  });
}

export const receiptScanningQueries = {
  historyOptions,
  fileOptions,
  listScansOptions,
  getScanOptions,
  matchScanOptions,
};

export const receiptScanningQueryResolver: Record<string, QueryResolver> = {
  // "match" calls the scanning service and isn't re-run after mutations.
  [RECEIPT_SCANNING_QUERY_KEY]: ([, kind, value]) => {
    if (kind === "list") {
      if (value === null) return listScansOptions();
      return typeof value === "string" ? listScansOptions(value) : undefined;
    }
    if (kind === "file" && typeof value === "string") return fileOptions(value);
    if (kind === "scan" && typeof value === "string") return getScanOptions(value);
    return undefined;
  },
};
