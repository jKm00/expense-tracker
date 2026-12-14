import { useDeferredValue, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { ArrowUpRight, Package, Search, Store, Tag } from "lucide-react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis, useActiveTooltipLabel } from "recharts";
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
import { cn } from "@/lib/utils";
import { formatAmountNoDecimals } from "@/utils/format";
import { formatMoney } from "@/features/monthly-report/monthly-report.utils";
import { YearDetails, YearDetailsItem } from "../year-in-review.models";
import { yearInReviewQueries } from "../year-in-review.queries";
import { YearOverviewPurchasesSheet } from "./year-overview-purchases-sheet";
import { getYearDetailsItemKey, toMonthlyChartData } from "../year-in-review.utils";

type ExplorerTab = "products" | "tags" | "stores";

const tabs = [
  { tab: "products", label: "Products", icon: Package, noun: "product" },
  { tab: "tags", label: "Tags", icon: Tag, noun: "tag" },
  { tab: "stores", label: "Stores", icon: Store, noun: "store" },
] as const;

const itemChartConfig = {
  amount: { label: "Spent", color: "var(--chart-2)" },
} satisfies ChartConfig;

/** Search any product, tag or store and see what it cost over the year. */
export function YearOverviewExplorer({ details }: { details: YearDetails }) {
  const { tab = "products", item: itemParam } = useSearch({
    from: "/_app/dashboard/year-overview",
  });
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const detailRef = useRef<HTMLDivElement>(null);

  const items = details[tab];
  const normalizedQuery = deferredQuery.trim().toLowerCase();
  const filtered = normalizedQuery
    ? items.filter((item) => item.name.toLowerCase().includes(normalizedQuery))
    : items;
  // Show the selected item while it matches the search; otherwise the biggest match.
  const selected =
    filtered.find((item) => getYearDetailsItemKey(item) === itemParam) ??
    filtered[0] ??
    null;
  const noun = tabs.find((t) => t.tab === tab)!.noun;

  function select(item: YearDetailsItem) {
    void navigate({
      from: "/dashboard/year-overview",
      to: "/dashboard/year-overview",
      search: (prev) => ({ ...prev, item: getYearDetailsItemKey(item) }),
      replace: true,
      resetScroll: false,
    });
    // On narrow screens the detail sits below the list; bring it into view.
    const top = detailRef.current?.getBoundingClientRect().top;
    if (top !== undefined && (top < 0 || top > window.innerHeight - 160)) {
      detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Explore your year</CardTitle>
        <CardDescription>
          Search any product, tag or store to see what it cost you in {details.review.year}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <nav
          aria-label="Explore by"
          className="inline-flex h-9 items-center gap-1 rounded-lg bg-muted p-1"
        >
          {tabs.map((t) => {
            const isActive = t.tab === tab;
            return (
              <Link
                key={t.tab}
                to="/dashboard/year-overview"
                search={(prev) => ({
                  ...prev,
                  tab: t.tab === "products" ? undefined : t.tab,
                  item: undefined,
                })}
                replace
                resetScroll={false}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "inline-flex h-7 items-center gap-1.5 rounded-md px-3 text-xs font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
                  isActive && "bg-background text-foreground shadow-sm",
                )}
              >
                <t.icon className="size-3.5" />
                {t.label}
                <span className="tabular-nums opacity-60">{details[t.tab].length}</span>
              </Link>
            );
          })}
        </nav>

        {items.length === 0 ? (
          <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
            {tab === "tags"
              ? "None of this year's spending is tagged yet."
              : `No ${noun}s with spending this year.`}
          </p>
        ) : (
          <div className="grid grid-cols-1 items-start gap-4 @4xl/year:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <div className="space-y-3">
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
                total={details.review.totalExpenses}
                selectedKey={selected ? getYearDetailsItemKey(selected) : null}
                onSelect={select}
                emptyMessage={`No ${noun}s match "${deferredQuery.trim()}".`}
              />
            </div>
            <div ref={detailRef} className="scroll-mt-4">
              {selected && (
                <ItemDetail
                  item={selected}
                  tab={tab}
                  year={details.review.year}
                  total={details.review.totalExpenses}
                />
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function ItemList({
  items,
  total,
  selectedKey,
  onSelect,
  emptyMessage,
}: {
  items: YearDetailsItem[];
  total: number;
  selectedKey: string | null;
  onSelect: (item: YearDetailsItem) => void;
  emptyMessage: string;
}) {
  if (items.length === 0) {
    return <p className="px-1 py-6 text-center text-sm text-muted-foreground">{emptyMessage}</p>;
  }

  const max = items.reduce((m, item) => Math.max(m, item.amount), 0);

  return (
    <ul className="-mx-1 max-h-[26rem] space-y-0.5 overflow-y-auto px-1">
      {items.map((item) => {
        const key = getYearDetailsItemKey(item);
        const isSelected = key === selectedKey;
        return (
          <li key={key}>
            <button
              type="button"
              onClick={() => onSelect(item)}
              aria-pressed={isSelected}
              className={cn(
                "w-full rounded-lg px-2.5 py-2 text-left transition-colors outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring",
                isSelected && "bg-muted",
              )}
            >
              <span className="flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate font-medium">{item.name}</span>
                <span className="shrink-0 tabular-nums">{formatMoney(item.amount)}</span>
              </span>
              <span className="mt-1.5 flex items-center gap-2">
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                  <span
                    className="block h-full rounded-full bg-primary/70"
                    style={{ width: `${max > 0 ? (item.amount / max) * 100 : 0}%` }}
                  />
                </span>
                <span className="w-10 shrink-0 text-right text-[11px] text-muted-foreground tabular-nums">
                  {formatShare(item.amount, total)}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function ItemDetail({
  item,
  tab,
  year,
  total,
}: {
  item: YearDetailsItem;
  tab: ExplorerTab;
  year: number;
  total: number;
}) {
  const queryClient = useQueryClient();
  const data = toMonthlyChartData(item.monthly);
  const itemKey = getYearDetailsItemKey(item);
  // The month whose bar is hovered or focused, and the one shown in the sheet.
  const activeMonthRef = useRef<number | null>(null);
  const [hoveredMonth, setHoveredMonth] = useState<number | null>(null);
  const [sheet, setSheet] = useState<{ month: number; side: "right" | "bottom" } | null>(
    null,
  );
  const [isSheetOpen, setIsSheetOpen] = useState(false);

  function toMonth(label: unknown) {
    const month = data.findIndex((row) => row.label === label);
    return month >= 0 && item.monthly[month] > 0 ? month : null;
  }

  function prefetchMonth(month: number | null) {
    if (month === null) return;
    void queryClient.prefetchQuery(
      yearInReviewQueries.getYearItemPurchasesOptions(year, tab, itemKey, month),
    );
  }

  function openMonth(month: number | null) {
    if (month === null) return;
    setSheet({ month, side: window.innerWidth < 768 ? "bottom" : "right" });
    setIsSheetOpen(true);
  }
  const activeMonths = item.monthly.filter((amount) => amount > 0).length;
  const bestMonth = item.monthly.indexOf(Math.max(...item.monthly));
  const countLabel =
    tab === "products" ? "Times bought" : tab === "tags" ? "Purchases" : "Visits";
  const perLabel =
    tab === "products" ? "Per item" : tab === "tags" ? "Per purchase" : "Per visit";

  return (
    <div className="space-y-4 rounded-xl border p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
            {year}
          </p>
          <h3 className="truncate font-heading text-xl font-semibold tracking-tight">
            {item.name}
          </h3>
          <p className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground tabular-nums">
              {formatMoney(item.amount)}
            </span>{" "}
            · {formatShare(item.amount, total)} of your spending
          </p>
        </div>
        {item.id && tab !== "stores" && (
          <Button asChild variant="ghost" size="sm" className="shrink-0 text-muted-foreground">
            {tab === "products" ? (
              <Link to="/dashboard/products/$id" params={{ id: item.id }}>
                Open product
                <ArrowUpRight className="size-3.5" />
              </Link>
            ) : (
              <Link to="/dashboard/tags/$tagId" params={{ tagId: item.id }}>
                Open tag
                <ArrowUpRight className="size-3.5" />
              </Link>
            )}
          </Button>
        )}
      </div>

      <dl className="grid grid-cols-3 gap-3">
        <MiniStat label={countLabel} value={`${formatAmountNoDecimals(item.count)}×`} />
        <MiniStat
          label={perLabel}
          value={formatMoney(item.count > 0 ? item.amount / item.count : 0)}
        />
        <MiniStat
          label="Top month"
          value={activeMonths > 0 ? data[bestMonth].label : "–"}
        />
      </dl>

      <ChartContainer
        config={itemChartConfig}
        className={cn("h-[180px] w-full", hoveredMonth !== null && "cursor-pointer")}
        onKeyDown={(event) => {
          if (event.key !== "Enter" && event.key !== " ") return;
          if (activeMonthRef.current === null) return;
          event.preventDefault();
          openMonth(activeMonthRef.current);
        }}
      >
        <BarChart
          accessibilityLayer
          data={data}
          margin={{ left: 4, right: 4 }}
          onClick={(state) => openMonth(toMonth(state.activeLabel))}
          onMouseMove={(state) => {
            const month = toMonth(state.activeLabel);
            if (month === hoveredMonth) return;
            setHoveredMonth(month);
            prefetchMonth(month);
          }}
          onMouseLeave={() => setHoveredMonth(null)}
        >
          <ActiveMonthTracker
            onChange={(label) => {
              const month = toMonth(label);
              activeMonthRef.current = month;
              prefetchMonth(month);
            }}
          />
          <CartesianGrid vertical={false} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={60}
            tickFormatter={(value) => formatAmountNoDecimals(value)}
          />
          <ChartTooltip
            cursor={{ opacity: 0.6 }}
            content={
              <ChartTooltipContent
                formatter={(value) => (
                  <span className="font-mono tabular-nums">
                    {formatAmountNoDecimals(Number(value))} NOK
                  </span>
                )}
              />
            }
          />
          <Bar dataKey="amount" fill="var(--color-amount)" radius={4} />
        </BarChart>
      </ChartContainer>
      <p className="text-xs text-muted-foreground">
        Spent in {activeMonths} of 12 months
        {activeMonths > 0 && `, about ${formatMoney(item.amount / activeMonths)} in each`}.
        {activeMonths > 0 && " Select a bar to see its purchases."}
      </p>
      {sheet && (
        <YearOverviewPurchasesSheet
          open={isSheetOpen}
          onOpenChange={setIsSheetOpen}
          side={sheet.side}
          year={year}
          kind={tab}
          item={item}
          month={sheet.month}
        />
      )}
    </div>
  );
}

/** Reports the bar the tooltip points at, so the keyboard can open it too. */
function ActiveMonthTracker({ onChange }: { onChange: (label: unknown) => void }) {
  const label = useActiveTooltipLabel();
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  useEffect(() => {
    onChangeRef.current(label);
  }, [label]);
  return null;
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="truncate text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
        {label}
      </dt>
      <dd className="truncate text-base font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

function formatShare(amount: number, total: number) {
  if (total <= 0) return "0%";
  const share = (amount / total) * 100;
  return share > 0 && share < 1 ? "<1%" : `${Math.round(share)}%`;
}
