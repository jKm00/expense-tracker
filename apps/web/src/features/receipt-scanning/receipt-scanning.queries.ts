import { queryOptions } from "@tanstack/react-query";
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

export const receiptScanningQueries = {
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
    if (kind === "scan" && typeof value === "string") return getScanOptions(value);
    return undefined;
  },
};
