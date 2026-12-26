import { describe, expect, it } from "vitest";
import { hashKey, type QueryKey } from "@tanstack/react-query";
import { resolveRefreshableQuery } from "./query-resolvers";
import { transactionQueries } from "@/features/transactions/transactions.queries";
import { productQueries } from "@/features/products/products.queries";
import { tagsQueries } from "@/features/tags/tags.queries";
import { recurringQueries } from "@/features/recurring/recurring.queries";
import { shortcutQueries } from "@/features/shortcuts/shortcuts.queries";
import { storeQueries } from "@/features/stores/stores.queries";
import { shoppingQueries } from "@/features/shopping/shopping.queries";
import { homeQueries } from "@/features/home/home.queries";
import { analyticsQueries } from "@/features/analytics/analytics.queries";
import { integrationQueries } from "@/features/integrations/integration.queries";
import { receiptScanningQueries } from "@/features/receipt-scanning/receipt-scanning.queries";
import { yearInReviewQueries } from "@/features/year-in-review/year-in-review.queries";
import { reportQueries } from "@/features/report/report.queries";

// Single-flight sends query keys to the server as their hash (JSON), so the
// round trip is: key -> hash -> JSON.parse -> resolver -> same hash.
function roundTrip(queryKey: QueryKey) {
  const queryHash = hashKey(queryKey);
  const resolved = resolveRefreshableQuery(JSON.parse(queryHash));
  return resolved ? hashKey(resolved.queryKey) : null;
}

describe("resolveRefreshableQuery", () => {
  const refreshable: [string, QueryKey][] = [
    ["current month transactions", transactionQueries.getTransactionsOptions().queryKey],
    ["month transactions", transactionQueries.getTransactionsOptions(2026, 11).queryKey],
    ["current month KPIs", transactionQueries.getTransactionKpisOptions().queryKey],
    ["month KPIs", transactionQueries.getTransactionKpisOptions(2026, 0).queryKey],
    ["receipt transactions", transactionQueries.getByReceiptOptions("scan-1").queryKey],
    ["transaction", transactionQueries.getTransactionOptions("tx-1").queryKey],
    ["products", productQueries.getProductsOptions().queryKey],
    ["product KPIs", productQueries.getProductKpisOptions().queryKey],
    ["product", productQueries.getProductOptions("p-1").queryKey],
    ["product stats", productQueries.getProductStatsOptions("p-1").queryKey],
    ["product usage", productQueries.getProductUsageOptions("p-1").queryKey],
    ["tags", tagsQueries.getTagsOptions().queryKey],
    ["tag KPIs", tagsQueries.getTagKpisOptions().queryKey],
    ["tag", tagsQueries.getTagOptions("t-1").queryKey],
    ["recurrings", recurringQueries.getRecurringsOptions().queryKey],
    ["recurring", recurringQueries.getRecurringOptions("r-1").queryKey],
    ["shortcuts", shortcutQueries.getShortcutsOptions().queryKey],
    ["shortcut", shortcutQueries.getShortcutOptions("s-1").queryKey],
    ["stores", storeQueries.getStoresOptions().queryKey],
    ["shopping list", shoppingQueries.getShoppingListOptions().queryKey],
    ["home widgets", homeQueries.getHomeWidgetsOptions().queryKey],
    ["analytics preferences", analyticsQueries.getPreferencesOptions().queryKey],
    ["integration tokens", integrationQueries.getIntegrationTokensOptions().queryKey],
    ["year in review", yearInReviewQueries.getYearInReviewOptions(2026).queryKey],
    [
      "month report",
      reportQueries.getReportOptions({ period: "month", year: 2026, month: 3 }).queryKey,
    ],
    [
      "year report",
      reportQueries.getReportOptions({ period: "year", year: 2026, month: 0 }).queryKey,
    ],
    [
      "day purchases",
      reportQueries.getReportPurchasesOptions({ year: 2026, month: 3, day: 4 }).queryKey,
    ],
    [
      "item purchases",
      reportQueries.getReportPurchasesOptions({
        year: 2026,
        month: 3,
        kind: "stores",
        itemKey: "name:Rema",
      }).queryKey,
    ],
    [
      "filtered explorer item",
      reportQueries.getReportItemOptions({
        period: "month",
        year: 2026,
        month: 3,
        kind: "tags",
        itemKey: "t-2",
        withTags: ["t-1"],
      }).queryKey,
    ],
    ["scans", receiptScanningQueries.listScansOptions().queryKey],
    ["scans page", receiptScanningQueries.listScansOptions("cursor-1").queryKey],
    ["scan file", receiptScanningQueries.fileOptions("scan-1").queryKey],
    ["scan", receiptScanningQueries.getScanOptions("scan-1").queryKey],
  ];

  it.each(refreshable)("rebuilds the %s query from its key", (_name, queryKey) => {
    expect(roundTrip(queryKey)).toBe(hashKey(queryKey));
  });

  it("leaves infinite queries to invalidation", () => {
    expect(roundTrip(productQueries.getProductListOptions({ group: "tagged" }).queryKey)).toBeNull();
    expect(roundTrip(tagsQueries.getTagListOptions().queryKey)).toBeNull();
    expect(roundTrip(integrationQueries.getIntegrationRequestLogsOptions(null).queryKey)).toBeNull();
  });

  it("ignores unknown keys", () => {
    expect(roundTrip(["unknown"])).toBeNull();
    // Matching a scan calls the scanning service; it's never re-run.
    expect(roundTrip(receiptScanningQueries.matchScanOptions("scan-1").queryKey)).toBeNull();
    expect(roundTrip([42])).toBeNull();
  });
});
