import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useCanGoBack, useNavigate, useRouter } from "@tanstack/react-router";
import { FullTransaction } from "@/features/transactions/transactions.models";
import { RecurringWithProduct } from "@/features/recurring/recurring.models";
import {
  calculateAnalyticsMetrics,
  calculateFixedVariableMetrics,
  averageRecords,
  buildDailyExpensesData,
} from "@/features/analytics/analytics.calculations";
import { AnalyticsKpiGrid } from "./analytics-kpi-grid";
import {
  DailyActivityChart,
  type DailyActivityBarSelection,
} from "./daily-activity-chart";
import { CumulativeSpendingChart } from "./cumulative-spending-chart";
import {
  buildExpenseEntries,
  buildProductInsights,
  buildTagInsights,
  type AnalyticsSearchOption,
  type ChartExclusionOption,
  FocusPanel,
  MobileFocusSheet,
  ProductTreemap,
  RecurringSavingsList,
  TagSpendingList,
} from "./analytics-insights";
import { analyticsMutations } from "@/features/analytics/analytics.mutations";
import {
  type AnalyticsFocus,
  parseAnalyticsFocus,
  serializeAnalyticsFocus,
} from "@/features/analytics/analytics.utils";
import { AnalyticsPreferences } from "@/features/analytics/analytics.models";
import { ProductWithTag } from "@/features/products/products.models";
import { Tag } from "@/features/tags/tags.models";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, EmptyStateMessage } from "@/components/custom/empty-state";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { formatAmountNoDecimals } from "@/utils/format";
import dayjs from "dayjs";
import { ChevronRight, MousePointerClick, Receipt, X } from "lucide-react";
import { toast } from "sonner";

type FocusTarget =
  | { type: "tag"; id: string; name: string }
  | { type: "product"; id: string; name: string };

type DayFocusTarget = DailyActivityBarSelection & {
  type: "day";
  title: string;
  periodLabel: string;
};

type ComparisonPeriod = {
  year: number;
  month: number;
  transactions: FullTransaction[];
};

type AnalyticsDashboardProps = {
  transactions: FullTransaction[];
  /** One month, or several that are averaged. */
  comparisonPeriods: ComparisonPeriod[];
  comparisonLabel: string;
  recurrings: RecurringWithProduct[];
  analyticsPreferences: AnalyticsPreferences | null;
  products: ProductWithTag[];
  tags: Tag[];
  isProductsLoading: boolean;
  isTagsLoading: boolean;
  month: number;
  year: number;
  focus: string | undefined;
  /** "report" when opened from a report link. */
  from: "report" | undefined;
};

export function AnalyticsDashboard({
  transactions,
  comparisonPeriods,
  comparisonLabel,
  recurrings,
  analyticsPreferences,
  products,
  tags,
  isProductsLoading,
  isTagsLoading,
  month,
  year,
  focus,
  from,
}: AnalyticsDashboardProps) {
  const navigate = useNavigate();
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const [isMobileFocusOpen, setIsMobileFocusOpen] = useState(false);
  // A page opened with a focus (e.g. a link from the report) shows it in the
  // sheet on mobile; desktop has the side panel. After mount, so SSR matches.
  useEffect(() => {
    if (focus !== undefined && !window.matchMedia("(min-width: 1280px)").matches) {
      setIsMobileFocusOpen(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on mount
  }, []);
  const [mobileSearchType, setMobileSearchType] = useState<
    FocusTarget["type"] | null
  >(null);
  const dailySectionRef = useRef<HTMLDivElement>(null);
  const tagSectionRef = useRef<HTMLDivElement>(null);
  const productSectionRef = useRef<HTMLDivElement>(null);
  const updateExclusionsMutation = analyticsMutations.updateExclusions();
  const excludedTagIds = analyticsPreferences?.excludedTagIds ?? [];
  const excludedProductIds = analyticsPreferences?.excludedProductIds ?? [];

  const metrics = useMemo(
    () => calculateAnalyticsMetrics(transactions, month, year),
    [transactions, month, year],
  );
  // Months without data are left out of the average, like the report's
  // "usual", so a new user isn't compared with empty months.
  const comparisonPeriodsWithData = useMemo(
    () => comparisonPeriods.filter((period) => period.transactions.length > 0),
    [comparisonPeriods],
  );
  const comparisonTransactions = useMemo(
    () => comparisonPeriodsWithData.flatMap((period) => period.transactions),
    [comparisonPeriodsWithData],
  );
  const comparisonMetrics = useMemo(
    () =>
      averageRecords(
        comparisonPeriodsWithData.map((period) =>
          calculateAnalyticsMetrics(period.transactions, period.month, period.year),
        ),
        calculateAnalyticsMetrics([]),
      ),
    [comparisonPeriodsWithData],
  );
  const dailyChartData = useMemo(
    () =>
      buildDailyExpensesData(
        transactions,
        comparisonTransactions,
        month,
        year,
        Math.max(1, comparisonPeriodsWithData.length),
      ),
    [transactions, comparisonTransactions, comparisonPeriodsWithData, month, year],
  );

  const fixedVariableMetrics = useMemo(
    () => calculateFixedVariableMetrics(transactions),
    [transactions],
  );

  const comparisonFixedVariableMetrics = useMemo(
    () =>
      averageRecords(
        comparisonPeriodsWithData.map((period) =>
          calculateFixedVariableMetrics(period.transactions),
        ),
        calculateFixedVariableMetrics([]),
      ),
    [comparisonPeriodsWithData],
  );

  const expenseEntries = useMemo(
    () => buildExpenseEntries(transactions),
    [transactions],
  );
  const tagInsights = useMemo(
    () => buildTagInsights(expenseEntries, excludedTagIds),
    [excludedTagIds, expenseEntries],
  );
  const unfilteredTagInsights = useMemo(
    () => buildTagInsights(expenseEntries),
    [expenseEntries],
  );
  const productInsights = useMemo(
    () => buildProductInsights(expenseEntries, excludedProductIds),
    [excludedProductIds, expenseEntries],
  );
  const unfilteredProductInsights = useMemo(
    () => buildProductInsights(expenseEntries),
    [expenseEntries],
  );
  const tagConfigOptions = useMemo(
    () =>
      buildChartExclusionOptions(
        tags,
        unfilteredTagInsights,
        unfilteredTagInsights.some((tag) => tag.id === "untagged")
          ? [{ id: "untagged", name: "Untagged" }]
          : [],
      ),
    [tags, unfilteredTagInsights],
  );
  const tagSearchOptions = useMemo(
    () => buildTagSearchOptions(tags, unfilteredTagInsights),
    [tags, unfilteredTagInsights],
  );
  const productConfigOptions = useMemo(
    () =>
      buildChartExclusionOptions(
        products,
        unfilteredProductInsights,
        unfilteredProductInsights
          .filter((product) => product.id === "unknown")
          .map((product) => ({ id: product.id, name: product.name })),
      ),
    [products, unfilteredProductInsights],
  );
  const productSearchOptions = useMemo(
    () => buildProductSearchOptions(products, unfilteredProductInsights),
    [products, unfilteredProductInsights],
  );
  const focusParam = useMemo(() => parseAnalyticsFocus(focus), [focus]);
  const focusTarget = useMemo<FocusTarget | null>(() => {
    if (!focusParam || focusParam.type === "day") return null;
    const { type, id } = focusParam;
    const name =
      type === "tag"
        ? (unfilteredTagInsights.find((tag) => tag.id === id)?.name ??
          tags.find((tag) => tag.id === id)?.name)
        : (unfilteredProductInsights.find((product) => product.id === id)
            ?.name ?? products.find((product) => product.id === id)?.name);
    return name ? { type, id, name } : null;
  }, [focusParam, products, tags, unfilteredProductInsights, unfilteredTagInsights]);
  const dayFocusTarget = useMemo<DayFocusTarget | null>(() => {
    if (focusParam?.type !== "day") return null;
    const { day, series } = focusParam;
    const single = series === "current" ? { year, month } : comparisonPeriods[0];
    return {
      type: "day",
      day,
      series,
      title:
        series === "comparison" && comparisonPeriods.length > 1
          ? `Day ${day} of the last ${comparisonPeriods.length} months`
          : dayjs(new Date(single.year, single.month, day)).format("D MMMM YYYY"),
      periodLabel: series === "current" ? "Current period" : comparisonLabel,
    };
  }, [comparisonLabel, comparisonPeriods, focusParam, month, year]);
  const hasActiveDrilldown = focusTarget !== null || dayFocusTarget !== null;

  function setFocus(next: AnalyticsFocus | null) {
    void navigate({
      to: "/dashboard/analytics",
      search: (prev) => ({
        ...prev,
        focus: next ? serializeAnalyticsFocus(next) : undefined,
        // Picking something here means the user is exploring now.
        from: undefined,
      }),
      replace: true,
      resetScroll: false,
    });
  }

  const hiddenTagCount = excludedTagIds.length;
  const hiddenProductCount = excludedProductIds.length;
  const allTagsHidden =
    unfilteredTagInsights.length > 0 && tagInsights.length === 0;
  const allProductsHidden =
    unfilteredProductInsights.length > 0 && productInsights.length === 0;

  const dayTransactions = useMemo(() => {
    if (!dayFocusTarget) return [];

    const sourceTransactions =
      dayFocusTarget.series === "current"
        ? transactions
        : comparisonTransactions;

    return sourceTransactions.filter(
      (transaction) =>
        dayjs(transaction.date).date() === dayFocusTarget.day &&
        transaction.entries.some((entry) => entry.type === "expense"),
    );
  }, [comparisonTransactions, dayFocusTarget, transactions]);

  function preserveScrollAnchor(anchorElement: HTMLElement | null | undefined) {
    const isDesktop =
      typeof window !== "undefined" &&
      window.matchMedia("(min-width: 1280px)").matches;
    const anchorTop = isDesktop
      ? anchorElement?.getBoundingClientRect().top
      : undefined;

    return () => {
      if (!anchorElement || anchorTop === undefined) return;

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          window.scrollBy({
            top: anchorElement.getBoundingClientRect().top - anchorTop,
            behavior: "auto",
          });
        });
      });
    };
  }

  function selectFocusTarget(
    target: FocusTarget,
    options: { source?: "chart" | "search" } = {},
  ) {
    const isDesktop =
      typeof window !== "undefined" &&
      window.matchMedia("(min-width: 1280px)").matches;
    const anchorElement =
      target.type === "tag" ? tagSectionRef.current : productSectionRef.current;
    const restoreAnchor = preserveScrollAnchor(anchorElement);

    setFocus({ type: target.type, id: target.id });
    setMobileSearchType(
      options.source === "search" && !isDesktop ? target.type : null,
    );
    if (!isDesktop) {
      setIsMobileFocusOpen(true);
      return;
    }

    restoreAnchor();
  }

  function selectDayFocusTarget(selection: DailyActivityBarSelection) {
    const isDesktop =
      typeof window !== "undefined" &&
      window.matchMedia("(min-width: 1280px)").matches;
    const restoreAnchor = preserveScrollAnchor(dailySectionRef.current);

    setFocus({ type: "day", day: selection.day, series: selection.series });
    setMobileSearchType(null);
    if (!isDesktop) {
      setIsMobileFocusOpen(true);
      return;
    }

    restoreAnchor();
  }

  function closeFocusTarget() {
    const restoreAnchor = preserveScrollAnchor(
      dayFocusTarget
        ? dailySectionRef.current
        : focusTarget?.type === "tag"
          ? tagSectionRef.current
          : productSectionRef.current,
    );

    setFocus(null);
    setMobileSearchType(null);
    setIsMobileFocusOpen(false);
    restoreAnchor();
  }

  function openMobileSearch(type: FocusTarget["type"]) {
    setFocus(null);
    setMobileSearchType(type);
    setIsMobileFocusOpen(true);
  }

  function returnToMobileSearch() {
    setFocus(null);
    setIsMobileFocusOpen(true);
  }

  function clearSearchFocus(type: FocusTarget["type"]) {
    if (focusTarget?.type === type) {
      closeFocusTarget();
    }
  }

  function handleMobileFocusOpenChange(open: boolean) {
    if (!open) {
      // Opened from a report link: closing the sheet returns to the report,
      // where the user was, instead of leaving them on Explore.
      if (from === "report") {
        setIsMobileFocusOpen(false);
        if (canGoBack) {
          router.history.back();
        } else {
          void navigate({
            to: "/dashboard/analytics",
            search: (prev) => ({
              ...prev,
              view: undefined,
              focus: undefined,
              from: undefined,
            }),
            replace: true,
          });
        }
        return;
      }
      closeFocusTarget();
      return;
    }

    setIsMobileFocusOpen(true);
  }

  async function saveTagExclusions(ids: string[]) {
    const result = await updateExclusionsMutation.mutateAsync({
      type: "tag",
      ids,
    });
    const [error] = result;
    if (error) {
      toast.error("Could not save tag chart configuration. Please try again.");
      return false;
    }

    if (focusTarget?.type === "tag" && ids.includes(focusTarget.id)) {
      closeFocusTarget();
    }
    return true;
  }

  async function saveProductExclusions(ids: string[]) {
    const result = await updateExclusionsMutation.mutateAsync({
      type: "product",
      ids,
    });
    const [error] = result;
    if (error) {
      toast.error(
        "Could not save product chart configuration. Please try again.",
      );
      return false;
    }

    if (focusTarget?.type === "product" && ids.includes(focusTarget.id)) {
      closeFocusTarget();
    }
    return true;
  }

  return (
    <div className="@container/analytics">
      <div
        className={cn(
          "grid items-start gap-4",
          hasActiveDrilldown
            ? "@5xl/analytics:grid-cols-[minmax(0,1fr)_360px] @7xl/analytics:grid-cols-[minmax(0,1fr)_400px]"
            : "@min-[96rem]/analytics:grid-cols-[minmax(0,1fr)_400px]",
        )}
      >
        <div className="min-w-0 space-y-4 @container/main">
          <AnalyticsKpiGrid
            metrics={metrics}
            comparisonMetrics={comparisonMetrics}
            fixedVariableMetrics={fixedVariableMetrics}
            comparisonFixedVariableMetrics={comparisonFixedVariableMetrics}
            transactionCount={transactions.length}
            comparisonTransactionCount={comparisonMetrics.transactionCount}
          />

          <div
            ref={dailySectionRef}
            className="grid gap-4 @5xl/main:grid-cols-2"
          >
            <CumulativeSpendingChart
              dailyData={dailyChartData}
              isEmpty={transactions.length === 0}
              month={month}
              year={year}
              comparisonLabel={comparisonLabel}
            />
            <DailyActivityChart
              chartData={dailyChartData}
              isEmpty={transactions.length === 0}
              month={month}
              year={year}
              comparisonLabel={comparisonLabel}
              selectedBar={dayFocusTarget}
              onBarSelect={selectDayFocusTarget}
            />
          </div>

          <div ref={tagSectionRef}>
            <TagSpendingList
              tags={tagInsights}
              allHidden={allTagsHidden}
              hiddenCount={hiddenTagCount}
              configOptions={tagConfigOptions}
              searchOptions={tagSearchOptions}
              excludedIds={excludedTagIds}
              isSearchLoading={isTagsLoading}
              isSavingExclusions={updateExclusionsMutation.isPending}
              onSaveExclusions={saveTagExclusions}
              selectedTarget={focusTarget}
              onSelect={selectFocusTarget}
              onSearchSelect={(target) =>
                selectFocusTarget(target, { source: "search" })
              }
              onSearchClear={() => clearSearchFocus("tag")}
              onMobileSearchOpen={() => openMobileSearch("tag")}
            />
          </div>

          <div ref={productSectionRef}>
            <ProductTreemap
              products={productInsights}
              allHidden={allProductsHidden}
              hiddenCount={hiddenProductCount}
              configOptions={productConfigOptions}
              searchOptions={productSearchOptions}
              excludedIds={excludedProductIds}
              isSearchLoading={isProductsLoading}
              isSavingExclusions={updateExclusionsMutation.isPending}
              onSaveExclusions={saveProductExclusions}
              selectedTarget={focusTarget}
              onSelect={selectFocusTarget}
              onSearchSelect={(target) =>
                selectFocusTarget(target, { source: "search" })
              }
              onSearchClear={() => clearSearchFocus("product")}
              onMobileSearchOpen={() => openMobileSearch("product")}
            />
          </div>

          <RecurringSavingsList recurrings={recurrings} />
        </div>

        <aside
          className={cn(
            "hidden h-[calc(100svh-3rem)] overflow-y-auto",
            hasActiveDrilldown
              ? "@5xl/analytics:sticky @5xl/analytics:top-6 @5xl/analytics:block"
              : "@min-[96rem]/analytics:sticky @min-[96rem]/analytics:top-6 @min-[96rem]/analytics:block",
          )}
        >
          {dayFocusTarget ? (
            <DayTransactionsPanel
              target={dayFocusTarget}
              transactions={dayTransactions}
              onClose={closeFocusTarget}
            />
          ) : focusTarget ? (
            <FocusPanel
              target={focusTarget}
              entries={expenseEntries}
              onClose={closeFocusTarget}
            />
          ) : (
            <DrilldownEmptyState />
          )}
        </aside>
      </div>

      <MobileFocusSheet
        target={focusTarget}
        entries={expenseEntries}
        searchType={mobileSearchType}
        searchOptions={
          mobileSearchType === "tag" ? tagSearchOptions : productSearchOptions
        }
        isSearchLoading={
          mobileSearchType === "tag" ? isTagsLoading : isProductsLoading
        }
        open={
          isMobileFocusOpen &&
          dayFocusTarget === null &&
          (focusTarget !== null || mobileSearchType !== null)
        }
        onSearchSelect={(target) =>
          selectFocusTarget(target, { source: "search" })
        }
        onReturnToSearch={returnToMobileSearch}
        onOpenChange={handleMobileFocusOpenChange}
      />
      <MobileDayTransactionsSheet
        target={dayFocusTarget}
        transactions={dayTransactions}
        open={isMobileFocusOpen && dayFocusTarget !== null}
        onOpenChange={handleMobileFocusOpenChange}
      />
    </div>
  );
}

function DrilldownEmptyState() {
  return (
    <Card className="h-full overflow-hidden bg-card">
      <CardContent className="flex min-h-full flex-1 items-center justify-center p-6 text-center">
        <div className="max-w-[280px] space-y-4">
          <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary/10 ring-1 ring-primary/15">
            <MousePointerClick className="size-6 text-primary" />
          </div>
          <div className="space-y-1.5">
            <CardTitle>Nothing selected</CardTitle>
            <CardDescription>
              Click a daily bar, tag block, or product block to pin its details
              here.
            </CardDescription>
          </div>
          <div className="rounded-xl border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
            Details stay visible while you continue scanning the dashboard.
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function MobileDayTransactionsSheet({
  target,
  transactions,
  open,
  onOpenChange,
}: {
  target: DayFocusTarget | null;
  transactions: FullTransaction[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Sheet open={open && !!target} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="max-h-[88svh] overflow-y-auto rounded-t-2xl px-0 pb-4"
      >
        <SheetHeader className="pr-12 text-left">
          <SheetTitle>Daily transactions</SheetTitle>
          <SheetDescription>
            Expense transactions for the selected daily activity bar.
          </SheetDescription>
        </SheetHeader>
        <div className="px-4">
          <DayTransactionsPanel target={target} transactions={transactions} />
        </div>
      </SheetContent>
    </Sheet>
  );
}

function DayTransactionsPanel({
  target,
  transactions,
  onClose,
}: {
  target: DayFocusTarget | null;
  transactions: FullTransaction[];
  onClose?: () => void;
}) {
  if (!target) return null;

  const total = transactions.reduce(
    (sum, transaction) => sum + calculateExpenseSubtotal(transaction),
    0,
  );

  return (
    <Card className="h-fit">
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle>{target.title}</CardTitle>
            <CardDescription>
              {target.periodLabel} · {transactions.length} transaction
              {transactions.length === 1 ? "" : "s"}
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="secondary">{formatMoney(total)}</Badge>
            {onClose && (
              <Button variant="ghost" size="icon-sm" onClick={onClose}>
                <X className="size-4" />
                <span className="sr-only">Close daily transactions</span>
              </Button>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {transactions.length === 0 ? (
          <EmptyState icon={Receipt}>
            <EmptyStateMessage>
              No expense transactions for this day in the selected period.
            </EmptyStateMessage>
          </EmptyState>
        ) : (
          <div className="space-y-2">
            {transactions.map((transaction) => {
              const expenseEntries = transaction.entries.filter(
                (entry) => entry.type === "expense",
              );
              const expenseSubtotal = calculateExpenseSubtotal(transaction);

              return (
                <Link
                  key={transaction.id}
                  to="/dashboard/transactions/$id"
                  params={{ id: transaction.id }}
                  className="block rounded-lg border bg-background transition-colors hover:bg-muted/50"
                >
                  <div className="flex items-center gap-3 p-3">
                    <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted">
                      <Receipt className="size-3.5 text-muted-foreground" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-medium text-foreground">
                          {transaction.store || "Transaction"}
                        </p>
                        {transaction.needsReview ? (
                          <Badge variant="outline">Needs review</Badge>
                        ) : null}
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        {dayjs(transaction.date).format("D MMM YYYY")} ·{" "}
                        {expenseEntries.length} expense item
                        {expenseEntries.length === 1 ? "" : "s"}
                      </p>
                    </div>
                    <span className="font-mono text-sm font-semibold tabular-nums text-expense">
                      {formatMoney(expenseSubtotal)}
                    </span>
                    <ChevronRight className="size-3.5 text-muted-foreground/40" />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function calculateExpenseSubtotal(transaction: FullTransaction) {
  return transaction.entries
    .filter((entry) => entry.type === "expense")
    .reduce(
      (sum, entry) => sum + Math.abs(Number(entry.price)) * entry.quantity,
      0,
    );
}

function formatMoney(value: number) {
  return `${formatAmountNoDecimals(value)} NOK`;
}

function buildChartExclusionOptions(
  catalogItems: Array<{ id: string; name: string }>,
  insights: Array<{ id: string; name: string; total: number; count: number }>,
  syntheticItems: Array<{ id: string; name: string }> = [],
): ChartExclusionOption[] {
  const context = new Map(
    insights.map((item) => [
      item.id,
      {
        total: item.total,
        count: item.count,
      },
    ]),
  );
  const options = new Map<string, ChartExclusionOption>();

  for (const item of [...catalogItems, ...syntheticItems]) {
    options.set(item.id, {
      id: item.id,
      name: item.name,
      ...context.get(item.id),
    });
  }

  for (const item of insights) {
    if (!options.has(item.id)) {
      options.set(item.id, {
        id: item.id,
        name: item.name,
        total: item.total,
        count: item.count,
      });
    }
  }

  return Array.from(options.values()).sort((a, b) => {
    const aHasSpend = a.total !== undefined;
    const bHasSpend = b.total !== undefined;
    if (aHasSpend !== bHasSpend) return aHasSpend ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
}

function buildTagSearchOptions(
  catalogItems: Array<{ id: string; name: string }>,
  insights: Array<{ id: string; name: string; total: number; count: number }>,
): AnalyticsSearchOption[] {
  const context = new Map(insights.map((item) => [item.id, item]));
  const options = new Map<string, AnalyticsSearchOption>();

  for (const item of catalogItems) {
    const insight = context.get(item.id);
    options.set(item.id, {
      type: "tag",
      id: item.id,
      name: item.name,
      total: insight?.total ?? 0,
      count: insight?.count ?? 0,
    });
  }

  const untagged = context.get("untagged");
  if (untagged) {
    options.set("untagged", {
      type: "tag",
      id: untagged.id,
      name: untagged.name,
      total: untagged.total,
      count: untagged.count,
    });
  }

  return Array.from(options.values());
}

function buildProductSearchOptions(
  catalogItems: ProductWithTag[],
  insights: Array<{ id: string; name: string; total: number; count: number }>,
): AnalyticsSearchOption[] {
  const context = new Map(insights.map((item) => [item.id, item]));
  const options = new Map<string, AnalyticsSearchOption>();

  for (const item of catalogItems) {
    const insight = context.get(item.id);
    options.set(item.id, {
      type: "product",
      id: item.id,
      name: item.name,
      total: insight?.total ?? 0,
      count: insight?.count ?? 0,
      aliases: item.aliases.map((alias) => ({
        name: alias.name,
        normalizedName: alias.normalizedName,
      })),
    });
  }

  const unknown = context.get("unknown");
  if (unknown) {
    options.set("unknown", {
      type: "product",
      id: unknown.id,
      name: unknown.name,
      total: unknown.total,
      count: unknown.count,
      aliases: [],
    });
  }

  return Array.from(options.values());
}
