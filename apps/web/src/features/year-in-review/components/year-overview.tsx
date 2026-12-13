import { useEffect, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import dayjs from "dayjs";
import { CalendarX, Gift, Plus } from "lucide-react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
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
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import {
  EmptyState,
  EmptyStateAction,
  EmptyStateMessage,
} from "@/components/custom/empty-state";
import { cn } from "@/lib/utils";
import { formatAmountNoDecimals } from "@/utils/format";
import { formatMoney } from "@/features/monthly-report/monthly-report.utils";
import { YearDetails, YearInReview } from "../year-in-review.models";
import { getAvailableReviewYear } from "../year-in-review.utils";
import { YearOverviewExplorer } from "./year-overview-explorer";

const monthlyChartConfig = {
  expenses: { label: "Spent", color: "var(--expense)" },
  income: { label: "Income", color: "var(--income)" },
} satisfies ChartConfig;

/** The Wrapped highlights as a regular page, plus an explorer for every item. */
export function YearOverview({ details }: { details: YearDetails }) {
  const { review } = details;

  if (review.transactionCount === 0) {
    return (
      <EmptyState icon={CalendarX}>
        <EmptyStateMessage>
          No transactions in {review.year}. Once you log some, your year shows up here.
        </EmptyStateMessage>
        <EmptyStateAction>
          <Button asChild size="sm" variant="outline">
            <Link to="/dashboard/transactions/new">
              <Plus className="size-4" />
              Create transaction
            </Link>
          </Button>
        </EmptyStateAction>
      </EmptyState>
    );
  }

  return (
    <div className="@container/year space-y-4">
      <YearOverviewSummary review={review} />
      <div className="grid items-start gap-4 @4xl/year:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <YearOverviewMonthly review={review} />
        <YearOverviewHighlights review={review} />
      </div>
      <YearOverviewExplorer details={details} />
    </div>
  );
}

function YearOverviewSummary({ review }: { review: YearInReview }) {
  const isCurrentYear = review.year === dayjs().year();
  // Client-only: the Wrapped story is seasonal and follows the visitor's local date.
  const [wrappedYear, setWrappedYear] = useState<number | null>(null);
  useEffect(() => setWrappedYear(getAvailableReviewYear()), []);

  return (
    <Card>
      <CardContent className="space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
              {isCurrentYear ? `${review.year} so far` : `${review.year} in review`}
            </p>
            <h2 className="font-heading text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
              {isCurrentYear ? "You've spent " : "You spent "}
              <span className="text-primary tabular-nums">
                {formatMoney(review.totalExpenses)}
              </span>
              {isCurrentYear ? " this year" : ` in ${review.year}`}
            </h2>
            <p className="max-w-2xl text-sm text-muted-foreground text-pretty">
              Your spending personality:{" "}
              <span className="font-medium text-foreground">{review.personality.title}</span>.{" "}
              {review.personality.description}
            </p>
          </div>
          {wrappedYear === review.year && (
            <Button asChild variant="outline" size="sm" className="shrink-0">
              <Link to="/dashboard/year-in-review" search={{ year: review.year }}>
                <Gift className="size-4" />
                Replay Wrapped
              </Link>
            </Button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 @3xl/year:grid-cols-4">
          <Stat label="Income" value={formatMoney(review.totalIncome)} />
          <Stat
            label={review.netBalance >= 0 ? "Saved" : "Overspent"}
            value={formatMoney(Math.abs(review.netBalance))}
            detail={
              review.totalIncome === 0
                ? "No income logged"
                : review.netBalance >= 0
                  ? `${Math.round(review.savingsRate)}% of income`
                  : `${Math.round(-review.savingsRate)}% more than you earned`
            }
            valueClassName={review.netBalance >= 0 ? "text-income" : "text-expense"}
          />
          <Stat
            label="Transactions"
            value={String(review.transactionCount)}
            detail={`On ${review.activeDays} ${review.activeDays === 1 ? "day" : "days"}`}
          />
          <Stat
            label="Items bought"
            value={formatAmountNoDecimals(review.itemsBought)}
            detail={
              review.transactionCount > 0
                ? `About ${Math.round(review.itemsBought / review.transactionCount)} per transaction`
                : undefined
            }
          />
        </div>
      </CardContent>
    </Card>
  );
}

function YearOverviewMonthly({ review }: { review: YearInReview }) {
  const data = review.monthly.map((m) => ({
    ...m,
    label: dayjs(new Date(review.year, m.month, 1)).format("MMM"),
  }));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Month by month</CardTitle>
        <CardDescription>
          {review.topMonth
            ? `${monthName(review.topMonth.month)} was your biggest month at ${formatMoney(review.topMonth.expenses)}.`
            : "Spending and income per month."}
          {review.quietestMonth && !isRunningMonth(review.year, review.quietestMonth.month)
            ? ` ${monthName(review.quietestMonth.month)} was the quietest at ${formatMoney(review.quietestMonth.expenses)}.`
            : null}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer config={monthlyChartConfig} className="h-[240px] w-full">
          <BarChart accessibilityLayer data={data} margin={{ left: 4, right: 4 }}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={64}
              tickFormatter={(value) => formatAmountNoDecimals(value)}
            />
            <ChartTooltip
              cursor={false}
              content={
                <ChartTooltipContent
                  labelFormatter={(_, payload) => {
                    const point = payload?.[0]?.payload as (typeof data)[number] | undefined;
                    return point ? `${monthName(point.month)} ${review.year}` : null;
                  }}
                  formatter={(value, name) => (
                    <div className="flex w-full justify-between gap-4">
                      <span className="text-muted-foreground">
                        {monthlyChartConfig[name as keyof typeof monthlyChartConfig]?.label}
                      </span>
                      <span className="font-mono tabular-nums">
                        {formatAmountNoDecimals(Number(value))} NOK
                      </span>
                    </div>
                  )}
                />
              }
            />
            <ChartLegend content={<ChartLegendContent />} />
            <Bar dataKey="expenses" fill="var(--color-expenses)" radius={4} />
            <Bar dataKey="income" fill="var(--color-income)" radius={4} />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}

function YearOverviewHighlights({ review }: { review: YearInReview }) {
  const rows: { label: string; value: ReactNode; detail?: string }[] = [];

  if (review.biggestTransaction) {
    rows.push({
      label: "Biggest splurge",
      value: formatMoney(review.biggestTransaction.amount),
      detail: `${review.biggestTransaction.store}, ${dayjs(review.biggestTransaction.date).format("MMMM D")}`,
    });
  }
  if (review.biggestDay) {
    rows.push({
      label: "Most expensive day",
      value: dayjs(review.biggestDay.date).format("dddd, MMMM D"),
      detail: formatMoney(review.biggestDay.amount),
    });
  }
  if (review.mostBoughtProduct) {
    rows.push({
      label: "Most bought",
      value: review.mostBoughtProduct.name,
      detail: `${review.mostBoughtProduct.count}× · ${formatMoney(review.mostBoughtProduct.amount)}`,
    });
  }
  if (review.topStores[0]) {
    const store = review.topStores[0];
    rows.push({
      label: "Go-to store",
      value: store.name,
      detail: `${store.count} ${store.count === 1 ? "visit" : "visits"} · ${formatMoney(store.amount)}`,
    });
  }
  if (review.busiestWeekday) {
    rows.push({
      label: "Busiest weekday",
      value: `${dayjs().day(review.busiestWeekday.weekday).format("dddd")}s`,
      detail: `${review.busiestWeekday.count} transactions`,
    });
  }
  rows.push({
    label: "Longest no-spend streak",
    value: `${review.longestNoSpendStreak} ${review.longestNoSpendStreak === 1 ? "day" : "days"}`,
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Highlights</CardTitle>
        <CardDescription>The moments that stood out</CardDescription>
      </CardHeader>
      <CardContent>
        <dl className="divide-y">
          {rows.map((row) => (
            <div
              key={row.label}
              className="flex items-baseline justify-between gap-4 py-2.5 first:pt-0 last:pb-0"
            >
              <dt className="shrink-0 text-sm text-muted-foreground">{row.label}</dt>
              <dd className="min-w-0 text-right">
                <p className="truncate text-sm font-medium">{row.value}</p>
                {row.detail && (
                  <p className="truncate text-xs text-muted-foreground">{row.detail}</p>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}

function Stat({
  label,
  value,
  detail,
  valueClassName,
}: {
  label: string;
  value: string;
  detail?: string;
  valueClassName?: string;
}) {
  return (
    <div className="rounded-lg border px-3 py-2.5">
      <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
        {label}
      </p>
      <p className={cn("mt-0.5 text-lg font-semibold tracking-tight tabular-nums", valueClassName)}>
        {value}
      </p>
      {detail && <p className="text-xs text-muted-foreground">{detail}</p>}
    </div>
  );
}

/** The current month is still running, so calling it the quietest would mislead. */
function isRunningMonth(year: number, month: number) {
  const now = dayjs();
  return now.year() === year && now.month() === month;
}

function monthName(month: number) {
  return dayjs(new Date(2000, month, 1)).format("MMMM");
}
