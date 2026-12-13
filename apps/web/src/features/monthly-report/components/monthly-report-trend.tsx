import { useNavigate } from "@tanstack/react-router";
import dayjs from "dayjs";
import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from "recharts";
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
import { formatAmountNoDecimals } from "@/utils/format";
import { MonthlyReport } from "../monthly-report.models";
import { STEADY_PERCENT, percentChange } from "../monthly-report.utils";

const chartConfig = {
  expenses: { label: "Spent", color: "var(--expense)" },
  income: { label: "Income", color: "var(--income)" },
} satisfies ChartConfig;

/** Six months of spending and income; a bar opens that month's report. */
export function MonthlyReportTrend({ report }: { report: MonthlyReport }) {
  const navigate = useNavigate();
  const data = report.trend.map((point) => ({
    ...point,
    label: dayjs(new Date(point.year, point.month, 1)).format("MMM"),
  }));

  function openMonth(index: number) {
    const point = report.trend[index];
    if (!point) return;
    void navigate({
      to: "/dashboard/analytics",
      search: (prev) => ({ ...prev, month: point.month, year: point.year }),
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>The last six months</CardTitle>
        <CardDescription>{getTrendSentence(report)}</CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="h-[220px] w-full">
          <BarChart accessibilityLayer data={data} margin={{ left: 4, right: 4 }}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={56}
              tickFormatter={(value) => formatAmountNoDecimals(value)}
            />
            <ChartTooltip
              cursor={false}
              content={
                <ChartTooltipContent
                  labelFormatter={(_, payload) => {
                    const point = payload?.[0]?.payload as (typeof data)[number] | undefined;
                    if (!point) return null;
                    const label = dayjs(new Date(point.year, point.month, 1)).format("MMMM YYYY");
                    return point.isPartial ? `${label} (so far)` : label;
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
            <ChartLegend content={<ChartLegendContent />} />
            {(["expenses", "income"] as const).map((key) => (
              <Bar
                key={key}
                dataKey={key}
                fill={`var(--color-${key})`}
                radius={4}
                className="cursor-pointer"
                onClick={(_, index) => openMonth(index)}
              >
                {data.map((point, index) => (
                  <Cell
                    key={index}
                    // The report's own month stands out; a running month is faded.
                    fillOpacity={
                      index === data.length - 1 ? (point.isPartial ? 0.55 : 1) : 0.45
                    }
                  />
                ))}
              </Bar>
            ))}
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}

function getTrendSentence(report: MonthlyReport) {
  const previous = report.trend.slice(0, -1).filter((point) => point.expenses > 0);
  if (previous.length === 0) return "Spending and income per month.";

  const average = previous.reduce((sum, point) => sum + point.expenses, 0) / previous.length;
  const change = percentChange(report.totals.expenses, average);
  if (report.isCurrentMonth || change === null) {
    return `You usually spend about ${formatAmountNoDecimals(average)} NOK a month.`;
  }
  if (Math.abs(change) < STEADY_PERCENT) {
    return "A typical month next to the ones before it.";
  }
  return `${Math.round(Math.abs(change))}% ${change > 0 ? "above" : "below"} your ${previous.length}-month average of ${formatAmountNoDecimals(average)} NOK.`;
}
