import {
  Suspense,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import {
  ArrowUpRight,
  ChevronRight,
  Package,
  Search,
  Store,
  Tag,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis, useActiveTooltipLabel } from "recharts";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  ExpectedError,
  ExpectedErrorMessage,
  ExpectedErrorTitle,
} from "@/components/custom/errors/expected-error";
import { UnexpectedError } from "@/components/custom/errors/unexpected-error";
import { Skeleton } from "@/components/ui/skeleton";
import { useIsMobile } from "@/hooks/use-media-query";
import { cn } from "@/lib/utils";
import { formatAmountNoDecimals } from "@/utils/format";
import type { ReportTagFilter } from "../report.dtos";
import type { Report, ReportItem, ReportItemKind } from "../report.models";
import { reportQueries } from "../report.queries";
import {
  STEADY_PERCENT,
  UNTAGGED_KEY,
  formatMoney,
  formatShare,
  formatShortMonth,
  ordinal,
  percentChange,
} from "../report.utils";
import {
  ReportPurchasesSheet,
  toPurchasesInput,
  type PurchasesTarget,
} from "./report-purchases-sheet";
import { ReportItemFilter, ReportItemFilterSkeleton } from "./report-item-filter";
import { ReportSplitBar } from "./report-split-bar";

const EXPLORER_ID = "report-explorer";

const tabs = [
  { tab: "products", label: "Products", icon: Package, noun: "product" },
  { tab: "tags", label: "Tags", icon: Tag, noun: "tag" },
  { tab: "stores", label: "Stores", icon: Store, noun: "store" },
] as const;

const itemChartConfig = {
  amount: { label: "Spent", color: "var(--chart-2)" },
} satisfies ChartConfig;

/**
 * Opens an item in the explorer: selects it, scrolls to the explorer, and on
 * mobile opens its detail sheet (the explorer reacts to `item` in the URL).
 */
export function useOpenExplorerItem() {
  const navigate = useNavigate();
  return (kind: ReportItemKind, key: string) => {
    void navigate({
      from: "/dashboard/analytics",
      to: "/dashboard/analytics",
      // The filter was for the item shown before.
      search: (prev) => ({
        ...prev,
        tab: kind === "products" ? undefined : kind,
        item: key,
        with: undefined,
        without: undefined,
      }),
      replace: true,
      resetScroll: false,
    }).then(() => {
      document.getElementById(EXPLORER_ID)?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };
}

/** Every product, tag and store of the period; one opens its 12-month trend and details. */
export function ReportExplorer({ report }: { report: Report }) {
  return (
    <Card id={EXPLORER_ID} className="scroll-mt-4">
      <CardHeader>
        <CardTitle>Explore</CardTitle>
        <CardDescription>
          Every product, tag and store {formatPeriod(report)}, and its trend
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Explorer report={report} />
      </CardContent>
    </Card>
  );
}

function isFiltered({ withTags, withoutTags }: ReportTagFilter) {
  return Boolean(withTags?.length || withoutTags?.length);
}

function formatPeriod(report: Report) {
  return report.month === null ? `in ${report.year}` : "this month";
}

function Explorer({ report }: { report: Report }) {
  const { tab = "products", item: itemParam, with: withTags, without: withoutTags } = useSearch({
    from: "/_app/dashboard/analytics",
  });
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);

  const items = report[tab];
  const normalizedQuery = deferredQuery.trim().toLowerCase();
  const filtered = normalizedQuery
    ? items.filter((item) => item.name.toLowerCase().includes(normalizedQuery))
    : items;
  const linked = items.find((item) => item.key === itemParam) ?? null;
  // Desktop always shows a detail: the linked item while it matches, else the biggest match.
  const selected =
    (linked && filtered.includes(linked) ? linked : null) ?? filtered[0] ?? null;
  const noun = tabs.find((t) => t.tab === tab)!.noun;
  const sheetRef = useRef<HTMLDivElement>(null);
  const activeTabRef = useRef<HTMLAnchorElement>(null);

  // A tab opened by a link (or the URL) may sit outside the scrolled pills.
  useEffect(() => {
    if (activeTabRef.current) revealPill(activeTabRef.current);
  }, [tab]);
  const periodLabel = formatPeriod(report);

  // The filter belongs to the item in the URL; another one starts without.
  function select(item: ReportItem | null, filter: ReportTagFilter = {}) {
    void navigate({
      from: "/dashboard/analytics",
      to: "/dashboard/analytics",
      search: (prev) => ({
        ...prev,
        item: item?.key,
        with: filter.withTags?.length ? filter.withTags : undefined,
        without: filter.withoutTags?.length ? filter.withoutTags : undefined,
      }),
      replace: true,
      resetScroll: false,
    });
  }

  function renderDetail(item: ReportItem) {
    return (
      <ItemDetail
        key={item.key}
        item={item}
        tab={tab}
        report={report}
        filter={item.key === itemParam ? { withTags, withoutTags } : {}}
        onFilterChange={(filter) => select(item, filter)}
        portalContainer={isMobile ? sheetRef : undefined}
      />
    );
  }

  return (
    <>
        {/* The container stays inside the card; the pills scroll within it when they don't fit. */}
        <nav aria-label="Explore by" className="flex h-9 max-w-full rounded-lg bg-muted p-1 md:w-fit">
          <div className="relative flex min-w-0 flex-1 items-center gap-1 overflow-x-auto rounded-md [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {tabs.map((t) => {
            const isActive = t.tab === tab;
            return (
              <Link
                key={t.tab}
                from="/dashboard/analytics"
                to="/dashboard/analytics"
                search={(prev) => ({
                  ...prev,
                  tab: t.tab === "products" ? undefined : t.tab,
                  item: undefined,
                  with: undefined,
                  without: undefined,
                })}
                replace
                resetScroll={false}
                aria-current={isActive ? "page" : undefined}
                ref={isActive ? activeTabRef : undefined}
                onClick={(event) => revealPill(event.currentTarget)}
                className={cn(
                  "inline-flex h-7 shrink-0 items-center justify-center gap-1.5 rounded-md px-3 text-xs font-medium whitespace-nowrap text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
                  isActive && "bg-background text-foreground shadow-sm",
                )}
              >
                <t.icon className="size-3.5" />
                {t.label}
                <span className="tabular-nums opacity-60">{report[t.tab].length}</span>
              </Link>
            );
          })}
          </div>
        </nav>

        {items.length === 0 ? (
          <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
            {`No ${noun}s with spending ${periodLabel}.`}
          </p>
        ) : (
          <div className="grid grid-cols-1 items-start gap-4 @4xl/report:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            {/* Side by side, the list is as tall as the detail and scrolls. It is
                taken out of the flow so a long list doesn't stretch the row. */}
            <div className="@4xl/report:relative @4xl/report:min-h-[28rem] @4xl/report:self-stretch">
              <div className="flex flex-col gap-3 @4xl/report:absolute @4xl/report:inset-0">
                <InputGroup>
                  <InputGroupAddon>
                    <Search />
                  </InputGroupAddon>
                  <InputGroupInput
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder={`Search ${items.length} ${noun}s`}
                    aria-label={`Search ${noun}s`}
                  />
                </InputGroup>
                <ItemList
                  items={filtered}
                  hasBaseline={report.baseline !== null}
                  selectedKey={isMobile ? null : (selected?.key ?? null)}
                  onSelect={(item) => select(item)}
                  emptyMessage={`No ${noun}s match "${deferredQuery.trim()}".`}
                />
              </div>
            </div>
            {!isMobile && selected && (
              <div className="rounded-xl border p-4">
                {renderDetail(selected)}
              </div>
            )}
          </div>
        )}
      {isMobile && (
        <Sheet open={linked !== null} onOpenChange={(open) => !open && select(null)}>
          <SheetContent
            ref={sheetRef}
            side="bottom"
            className="max-h-[88svh] gap-0 overflow-y-auto rounded-t-2xl outline-none"
          >
            {linked && (
              <>
                <SheetHeader className="sr-only">
                  <SheetTitle>{linked.name}</SheetTitle>
                  <SheetDescription>Spending on this {noun}</SheetDescription>
                </SheetHeader>
                <div className="px-4 pt-4 pb-6">
                  {renderDetail(linked)}
                </div>
              </>
            )}
          </SheetContent>
        </Sheet>
      )}
    </>
  );
}

/**
 * Scrolls the pill row just enough to show `pill` whole. Only the row moves:
 * `scrollIntoView` would scroll the page too.
 */
function revealPill(pill: HTMLElement) {
  const row = pill.parentElement;
  if (!row) return;
  // The row is `relative`, so offsetLeft is measured from it.
  const left = pill.offsetLeft;
  const right = left + pill.offsetWidth;
  const target =
    left < row.scrollLeft
      ? left
      : right > row.scrollLeft + row.clientWidth
        ? right - row.clientWidth
        : null;
  if (target !== null) row.scrollTo({ left: target, behavior: "smooth" });
}

function ItemList({
  items,
  hasBaseline,
  selectedKey,
  onSelect,
  emptyMessage,
}: {
  items: ReportItem[];
  hasBaseline: boolean;
  selectedKey: string | null;
  onSelect: (item: ReportItem) => void;
  emptyMessage: string;
}) {
  if (items.length === 0) {
    return <p className="px-1 py-6 text-center text-sm text-muted-foreground">{emptyMessage}</p>;
  }

  const max = items.reduce((m, item) => Math.max(m, item.amount), 0);

  return (
    <ul className="-mx-1 max-h-[28rem] space-y-0.5 overflow-y-auto px-1 @4xl/report:max-h-none @4xl/report:min-h-0 @4xl/report:flex-1">
      {items.map((item) => {
        const isSelected = item.key === selectedKey;
        return (
          <li key={item.key}>
            <button
              type="button"
              onClick={() => onSelect(item)}
              aria-pressed={selectedKey === null ? undefined : isSelected}
              className={cn(
                "group w-full rounded-lg px-2.5 py-2 text-left transition-colors outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring",
                isSelected && "bg-muted",
              )}
            >
              <span className="flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate font-medium">{item.name}</span>
                <span className="flex shrink-0 items-center gap-1 tabular-nums">
                  {formatMoney(item.amount)}
                  <ChevronRight className="size-3.5 self-center text-muted-foreground/50 md:hidden" />
                </span>
              </span>
              <span className="mt-1.5 flex items-center gap-2">
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted group-hover:bg-background">
                  <span
                    className="block h-full rounded-full bg-primary/70"
                    style={{ width: `${max > 0 ? (item.amount / max) * 100 : 0}%` }}
                  />
                </span>
                <span className="w-10 shrink-0 text-right text-[11px] text-muted-foreground tabular-nums">
                  {formatShare(item.share)}
                </span>
              </span>
              {hasBaseline && <UsualLabel item={item} />}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function UsualLabel({ item }: { item: ReportItem }) {
  if (item.baselineAmount === null) return null;
  const change = percentChange(item.amount, item.baselineAmount);
  const text =
    item.baselineAmount === 0
      ? "New, usually nothing"
      : change === null || Math.abs(change) < STEADY_PERCENT
        ? "About as usual"
        : `${Math.round(Math.abs(change))}% ${change > 0 ? "more" : "less"} than usual`;
  const tone =
    item.baselineAmount === 0 || change === null || Math.abs(change) < STEADY_PERCENT
      ? "text-muted-foreground"
      : change > 0
        ? "text-expense"
        : "text-income";

  return <span className={cn("mt-1 block text-[11px]", tone)}>{text}</span>;
}

/** The selected item: its tag filter, and the figures that pass it. */
function ItemDetail({
  item,
  tab,
  report,
  filter,
  onFilterChange,
  portalContainer,
}: {
  item: ReportItem;
  tab: ReportItemKind;
  report: Report;
  filter: ReportTagFilter;
  onFilterChange: (filter: ReportTagFilter) => void;
  portalContainer?: RefObject<HTMLElement | null>;
}) {
  // The figures of the previous filter stay up while the next ones load.
  const filterKey = JSON.stringify([filter.withTags ?? [], filter.withoutTags ?? []]);
  const shownKey = useDeferredValue(filterKey);
  const shownFilter = useMemo<ReportTagFilter>(() => {
    const [withTags, withoutTags] = JSON.parse(shownKey) as string[][];
    return {
      withTags: withTags.length ? withTags : undefined,
      withoutTags: withoutTags.length ? withoutTags : undefined,
    };
  }, [shownKey]);
  // A product's purchases mostly share its tags, so filtering them is all or nothing.
  const canFilter = tab !== "products" && item.key !== UNTAGGED_KEY;

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate font-heading text-xl font-semibold tracking-tight">{item.name}</h3>
        </div>
        {item.id && tab !== "stores" && item.key !== UNTAGGED_KEY && (
          <Button asChild variant="ghost" size="sm" className="shrink-0 text-muted-foreground max-md:mr-8">
            {tab === "products" ? (
              <Link to="/dashboard/products/$id" params={{ id: item.id }}>
                Open
                <ArrowUpRight className="size-3.5" />
              </Link>
            ) : (
              <Link to="/dashboard/tags/$tagId" params={{ tagId: item.id }}>
                Open
                <ArrowUpRight className="size-3.5" />
              </Link>
            )}
          </Button>
        )}
      </div>

      {canFilter && (
        <Suspense fallback={<ReportItemFilterSkeleton />}>
          <ReportItemFilter
            itemKey={item.key}
            filter={filter}
            onChange={onFilterChange}
            portalContainer={portalContainer}
          />
        </Suspense>
      )}

      <div
        className={cn("transition-opacity", shownKey !== filterKey && "opacity-60")}
        aria-busy={shownKey !== filterKey}
      >
        <Suspense fallback={<ItemFiguresSkeleton />}>
          {canFilter && isFiltered(shownFilter) ? (
            <FilteredItemFigures
              itemKey={item.key}
              tab={tab}
              report={report}
              filter={shownFilter}
              onClear={() => onFilterChange({})}
            />
          ) : (
            <ItemFigures item={item} tab={tab} report={report} filter={{}} />
          )}
        </Suspense>
      </div>
    </div>
  );
}

function FilteredItemFigures({
  itemKey,
  tab,
  report,
  filter,
  onClear,
}: {
  itemKey: string;
  tab: ReportItemKind;
  report: Report;
  filter: ReportTagFilter;
  onClear: () => void;
}) {
  const {
    data: [expectedError, item],
    error: unexpectedError,
  } = useSuspenseQuery(
    reportQueries.getReportItemOptions({
      period: report.period,
      year: report.year,
      month: report.month ?? 0,
      kind: tab,
      itemKey,
      ...filter,
    }),
  );

  if (unexpectedError) {
    return <UnexpectedError />;
  }

  if (expectedError) {
    let title: string;
    let message: string;

    const reason = expectedError.reason;
    switch (reason) {
      case "REPORT_ITEM_FUTURE_PERIOD":
        title = "This period hasn't started yet";
        message = "There's nothing to explore until it begins.";
        break;
      case "REPORT_ITEM_DB_ERROR":
        title = "Couldn't filter your spending";
        message = "Something went wrong while loading your transactions. Please try again!";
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

  if (!item) {
    return (
      <div className="space-y-3 rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
        <p>Nothing is left with these tags {formatPeriod(report)}.</p>
        <Button type="button" variant="outline" size="sm" onClick={onClear}>
          Clear filter
        </Button>
      </div>
    );
  }

  return <ItemFigures item={item} tab={tab} report={report} filter={filter} />;
}

function ItemFiguresSkeleton() {
  return (
    <div className="space-y-4" aria-hidden>
      <Skeleton className="h-5 w-56 max-w-full" />
      <div className="grid grid-cols-3 gap-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
      <Skeleton className="h-[210px] w-full md:h-[230px]" />
    </div>
  );
}

function ItemFigures({
  item,
  tab,
  report,
  filter,
}: {
  item: ReportItem;
  tab: ReportItemKind;
  report: Report;
  /** What `item` was narrowed down with, so its bars open the same purchases. */
  filter: ReportTagFilter;
}) {
  const queryClient = useQueryClient();
  const isMonth = report.month !== null;
  // One bar per day (month report) or month (year report), like the activity chart.
  const data = item.series.map((amount, i) => ({
    amount,
    label: isMonth ? String(i + 1) : formatShortMonth(i),
    month: isMonth ? report.month! : i,
    day: isMonth ? i + 1 : undefined,
  }));
  // The bar the tooltip points at, so the keyboard can open it too.
  const activeIndexRef = useRef<number | null>(null);
  const [target, setTarget] = useState<PurchasesTarget | null>(null);
  const [isSheetOpen, setIsSheetOpen] = useState(false);

  function toTarget(index: number): PurchasesTarget | null {
    const point = data[index];
    if (!point || point.amount <= 0) return null;
    return {
      year: report.year,
      month: point.month,
      day: point.day,
      kind: tab,
      itemKey: item.key,
      ...filter,
      title: item.name,
      amount: point.amount,
    };
  }

  function toIndex(tooltipIndex: unknown) {
    const index = Number(tooltipIndex);
    return tooltipIndex !== null && Number.isInteger(index) ? index : null;
  }

  function prefetch(index: number | null) {
    const next = index === null ? null : toTarget(index);
    if (!next) return;
    void queryClient.prefetchQuery(reportQueries.getReportPurchasesOptions(toPurchasesInput(next)));
  }

  function open(index: number | null) {
    const next = index === null ? null : toTarget(index);
    if (!next) return;
    setTarget(next);
    setIsSheetOpen(true);
  }

  const activeBars = item.series.filter((amount) => amount > 0).length;
  const barCount = isMonth ? report.daysElapsed : item.series.length;
  const unit = isMonth ? "days" : "months";
  const countLabel = tab === "products" ? "Bought" : tab === "tags" ? "Purchases" : "Visits";
  const perLabel = tab === "products" ? "Per item" : tab === "tags" ? "Per purchase" : "Per visit";
  const relatedLabel = tab === "products" ? "Tagged as" : "Where it went";
  const usualChange = percentChange(item.amount, item.baselineAmount);
  // Of everything spent, also when the item is filtered.
  const share =
    report.totals.expenses === 0 ? 0 : (item.amount / report.totals.expenses) * 100;

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground" role="status">
        <span className="font-medium text-foreground tabular-nums">{formatMoney(item.amount)}</span>{" "}
        · {formatShare(share)} of spending {formatPeriod(report)}
      </p>

      <dl className="grid grid-cols-3 gap-3">
        <MiniStat label={countLabel} value={`${formatAmountNoDecimals(item.count)}×`} />
        <MiniStat label={perLabel} value={formatMoney(item.count > 0 ? item.amount / item.count : 0)} />
        <MiniStat
          label="Usually"
          value={item.baselineAmount === null ? "–" : formatMoney(item.baselineAmount)}
          valueClassName={
            usualChange === null || Math.abs(usualChange) < STEADY_PERCENT
              ? undefined
              : usualChange > 0
                ? "text-expense"
                : "text-income"
          }
        />
      </dl>

      <div>
        <p className="mb-2 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
          {isMonth ? "Day by day" : "Month by month"}
        </p>
        <ChartContainer
          config={itemChartConfig}
          className="aspect-auto h-[160px] w-full md:h-[180px]"
          onKeyDown={(event) => {
            if (event.key !== "Enter" && event.key !== " ") return;
            if (activeIndexRef.current === null) return;
            event.preventDefault();
            open(activeIndexRef.current);
          }}
        >
          <BarChart
            accessibilityLayer
            data={data}
            margin={{ left: 0, right: 4 }}
            onClick={(state) => open(toIndex(state.activeTooltipIndex))}
            onMouseMove={(state) => prefetch(toIndex(state.activeTooltipIndex))}
          >
            <ActiveIndexTracker
              labels={data.map((point) => point.label)}
              onChange={(index) => {
                activeIndexRef.current = index;
                prefetch(index);
              }}
            />
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              interval={isMonth ? 6 : "preserveStartEnd"}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={44}
              tickCount={3}
              tickFormatter={(value) => formatAmountNoDecimals(value)}
            />
            <ChartTooltip
              cursor={{ opacity: 0.6 }}
              content={
                <ChartTooltipContent
                  labelFormatter={(_, payload) => {
                    const point = payload?.[0]?.payload as (typeof data)[number] | undefined;
                    if (!point) return null;
                    return isMonth ? ordinal(point.day!) : `${point.label} ${report.year}`;
                  }}
                  formatter={(value) => (
                    <span className="font-mono tabular-nums">
                      {formatAmountNoDecimals(Number(value))} NOK
                    </span>
                  )}
                />
              }
            />
            <Bar dataKey="amount" fill="var(--color-amount)" radius={isMonth ? 2 : 3} maxBarSize={28}>
              {data.map((point, i) => (
                <Cell key={i} style={{ cursor: point.amount > 0 ? "pointer" : "default" }} />
              ))}
            </Bar>
          </BarChart>
        </ChartContainer>
        <p className="mt-1 text-xs text-muted-foreground">
          {activeBars === 0
            ? `Nothing spent ${isMonth ? "this month" : `in ${report.year}`}.`
            : `Spent on ${activeBars} of ${barCount} ${unit}, about ${formatMoney(item.amount / activeBars)} each time. Tap a bar for its purchases.`}
        </p>
      </div>

      {item.related.length > 0 && (
        <div className="space-y-2">
          <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
            {relatedLabel}
          </p>
          {tab === "products" ? (
            // A purchase can carry several tags, so a product's tags overlap: chips, not a split.
            <ul className="flex flex-wrap gap-1.5">
              {item.related.map((related) => (
                <li
                  key={related.name}
                  className="rounded-full border bg-background px-2.5 py-1 text-xs"
                >
                  {related.name}{" "}
                  <span className="text-muted-foreground tabular-nums">{formatMoney(related.amount)}</span>
                </li>
              ))}
            </ul>
          ) : (
            // A tag's or store's products add up to its whole.
            <ReportSplitBar parts={item.related} total={item.amount} />
          )}
        </div>
      )}

      <ReportPurchasesSheet target={target} open={isSheetOpen} onOpenChange={setIsSheetOpen} />
    </div>
  );
}

/** Reports the bar the tooltip points at, so the keyboard can open it too. */
function ActiveIndexTracker({
  labels,
  onChange,
}: {
  labels: string[];
  onChange: (index: number | null) => void;
}) {
  const label = useActiveTooltipLabel();
  // Labels (day numbers or month names) are unique within a chart.
  const index = typeof label === "string" && labels.includes(label) ? labels.indexOf(label) : null;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  useEffect(() => {
    onChangeRef.current(index);
  }, [index]);
  return null;
}

function MiniStat({
  label,
  value,
  valueClassName,
}: {
  label: string;
  value: string;
  valueClassName?: string;
}) {
  return (
    <div className="min-w-0">
      <dt className="truncate text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
        {label}
      </dt>
      <dd className={cn("truncate text-base font-semibold tabular-nums", valueClassName)}>{value}</dd>
    </div>
  );
}
