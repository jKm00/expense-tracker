import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Bar, CartesianGrid, Cell, ComposedChart, Line, XAxis, YAxis } from "recharts";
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
import { useIsMobile } from "@/hooks/use-media-query";
import { formatAmountNoDecimals } from "@/utils/format";
import type { Report, ReportActivityPoint } from "../report.models";
import { formatMoney, formatShortMonth, ordinal } from "../report.utils";
import { reportQueries } from "../report.queries";
import {
  ReportPurchasesSheet,
  toPurchasesInput,
  type PurchasesTarget,
} from "./report-purchases-sheet";

const chartConfig = {
  expenses: { label: "Spent", color: "var(--expense)" },
  income: { label: "Income", color: "var(--income)" },
  usual: { label: "Usual", color: "var(--muted-foreground)" },
} satisfies ChartConfig;

/**
 * Spending per day (month report) or month (year report), with a line for
 * usual. A bar opens the transactions behind it.
 */
export function ReportActivity({ report }: { report: Report }) {
  const queryClient = useQueryClient();
  const isMobile = useIsMobile();
  const isMonth = report.month !== null;
  // Income lands on a day or two (salary) and dwarfs daily spending, so the
  // month chart shows spending only; income is in the headline.
  const showIncome = !isMonth;
  const hasUsual = report.activity.some((point) => point.usual !== null);
  const [target, setTarget] = useState<PurchasesTarget | null>(null);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [selectedKey, setSelectedKey] = useState<number | null>(null);

  const data = report.activity.map((point) => ({
    ...point,
    label: isMonth ? String(point.key) : formatShortMonth(point.key),
  }));

  function toTarget(point: ReportActivityPoint): PurchasesTarget {
    return {
      year: report.year,
      month: isMonth ? report.month! : point.key,
      day: isMonth ? point.key : undefined,
      title: "Spending",
      amount: point.expenses,
    };
  }

  function open(point: ReportActivityPoint) {
    if (point.expenses <= 0) return;
    setTarget(toTarget(point));
    setSelectedKey(point.key);
    setIsSheetOpen(true);
  }

  function prefetch(point: ReportActivityPoint | undefined) {
    if (!point || point.expenses <= 0) return;
    void queryClient.prefetchQuery(
      reportQueries.getReportPurchasesOptions(toPurchasesInput(toTarget(point))),
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{isMonth ? "Day by day" : "Month by month"}</CardTitle>
        <CardDescription>{getDescription(report)}</CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="aspect-auto h-[220px] w-full md:h-[260px]">
          <ComposedChart
            accessibilityLayer
            data={data}
            margin={{ left: 0, right: 4 }}
            barGap={2}
            onMouseMove={(state) => {
              if (state.activeTooltipIndex == null) return;
              prefetch(report.activity[Number(state.activeTooltipIndex)]);
            }}
          >
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              interval={isMonth ? (isMobile ? 6 : 2) : 0}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={52}
              tickCount={4}
              tickFormatter={(value) => formatCompact(Number(value))}
            />
            <ChartTooltip
              cursor={{ opacity: 0.4 }}
              content={
                <ChartTooltipContent
                  labelFormatter={(_, payload) => {
                    const point = payload?.[0]?.payload as (typeof data)[number] | undefined;
                    if (!point) return null;
                    return isMonth
                      ? `${ordinal(point.key)}`
                      : `${formatShortMonth(point.key)} ${report.year}`;
                  }}
                  formatter={(value, name) => (
                    <div className="flex w-full justify-between gap-4">
                      <span className="text-muted-foreground">
                        {chartConfig[name as keyof typeof chartConfig]?.label}
                      </span>
                      <span className="font-mono tabular-nums">
                        {formatAmountNoDecimals(Number(value))} NOK
                      </span>
                    </div>
                  )}
                />
              }
            />
            {(showIncome || hasUsual) && <ChartLegend content={<ChartLegendContent />} />}
            <Bar
              dataKey="expenses"
              fill="var(--color-expenses)"
              radius={[3, 3, 0, 0]}
              maxBarSize={isMonth ? 18 : 28}
            >
              {data.map((point) => (
                <Cell
                  key={point.key}
                  fill="var(--color-expenses)"
                  opacity={selectedKey !== null && isSheetOpen && selectedKey !== point.key ? 0.3 : 0.9}
                  style={{ cursor: point.expenses > 0 ? "pointer" : "default" }}
                  onClick={() => open(point)}
                />
              ))}
            </Bar>
            {showIncome && (
              <Bar
                dataKey="income"
                fill="var(--color-income)"
                radius={[3, 3, 0, 0]}
                maxBarSize={isMonth ? 18 : 28}
                opacity={0.8}
              />
            )}
            {hasUsual && (
              <Line
                dataKey="usual"
                type={isMonth ? "linear" : "monotone"}
                stroke="var(--color-usual)"
                strokeWidth={1.5}
                strokeDasharray="4 4"
                dot={false}
                activeDot={false}
                isAnimationActive={false}
              />
            )}
          </ComposedChart>
        </ChartContainer>
        <p className="mt-2 text-xs text-muted-foreground">
          {hasUsual
            ? isMonth
              ? "Dashed line: your average day in the months before. "
              : `Dashed line: the same month in ${report.year - 1}. `
            : ""}
          Tap a bar to see its purchases.
        </p>
      </CardContent>
      <ReportPurchasesSheet target={target} open={isSheetOpen} onOpenChange={setIsSheetOpen} />
    </Card>
  );
}

function getDescription(report: Report) {
  const spending = report.activity.filter((point) => point.expenses > 0);
  if (spending.length === 0) return "No spending yet.";
  const top = spending.reduce((max, point) => (point.expenses > max.expenses ? point : max));

  if (report.month !== null) {
    return `${spending.length} of ${report.daysElapsed} days with spending. Biggest: the ${ordinal(top.key)} at ${formatMoney(top.expenses)}.`;
  }
  const monthName = formatShortMonth(top.key);
  return `${monthName} was your biggest month at ${formatMoney(top.expenses)}.`;
}

/** "12k" instead of "12 000" so the axis stays narrow on a phone. */
function formatCompact(value: number) {
  if (Math.abs(value) >= 1000) {
    const thousands = value / 1000;
    return `${Number.isInteger(thousands) ? thousands : thousands.toFixed(1)}k`;
  }
  return formatAmountNoDecimals(value);
}
