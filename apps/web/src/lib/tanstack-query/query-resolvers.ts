import type { QueryKey } from "@tanstack/react-query";
import { analyticsQueryResolver } from "@/features/analytics/analytics.queries";
import { homeQueryResolver } from "@/features/home/home.queries";
import { monthlyReportQueryResolver } from "@/features/monthly-report/monthly-report.queries";
import { integrationQueryResolver } from "@/features/integrations/integration.queries";
import { receiptScanningQueryResolver } from "@/features/receipt-scanning/receipt-scanning.queries";
import { productQueryResolver } from "@/features/products/products.queries";
import { recurringQueryResolver } from "@/features/recurring/recurring.queries";
import { shoppingQueryResolver } from "@/features/shopping/shopping.queries";
import { storeQueryResolver } from "@/features/stores/stores.queries";
import { shortcutQueryResolver } from "@/features/shortcuts/shortcuts.queries";
import { tagQueryResolver } from "@/features/tags/tags.queries";
import { transactionQueryResolver } from "@/features/transactions/transactions.queries";
import { yearInReviewQueryResolver } from "@/features/year-in-review/year-in-review.queries";

export type RefreshableQueryOptions = {
  queryKey: QueryKey;
  queryFn?: unknown;
};

/**
 * Rebuilds a feature's query options from a query key, so the server can run
 * the query for a single-flight mutation. Returns undefined for keys it
 * doesn't know (those are invalidated on the client instead).
 */
export type QueryResolver = (
  queryKey: QueryKey,
) => RefreshableQueryOptions | undefined;

// Built lazily: the feature query modules import controllers, which import
// the single-flight middleware, which imports this module.
function getResolvers(): Record<string, QueryResolver> {
  return {
    ...analyticsQueryResolver,
    ...homeQueryResolver,
    ...integrationQueryResolver,
    ...monthlyReportQueryResolver,
    ...productQueryResolver,
    ...receiptScanningQueryResolver,
    ...recurringQueryResolver,
    ...shoppingQueryResolver,
    ...shortcutQueryResolver,
    ...storeQueryResolver,
    ...tagQueryResolver,
    ...transactionQueryResolver,
    ...yearInReviewQueryResolver,
  };
}

export function resolveRefreshableQuery(queryKey: QueryKey) {
  const [group] = queryKey;
  if (typeof group !== "string") return undefined;

  const options = getResolvers()[group]?.(queryKey);
  if (!options?.queryFn) return undefined;
  return options as RefreshableQueryOptions & {
    queryFn: (context: unknown) => Promise<unknown>;
  };
}
