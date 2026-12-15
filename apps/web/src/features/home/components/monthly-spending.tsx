import { Button } from "@/components/ui/button";
import { transactionQueries } from "@/features/transactions/transactions.queries";
import type { CalculationTransaction } from "@/features/analytics/analytics.calculations";
import { formatAmount, formatAmountNoDecimals } from "@/utils/format";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { useId } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { monthlySpending } from "../home.utils";

export default function MonthlySpending({
  transactions,
  today,
}: {
  transactions: CalculationTransaction[];
  today: Date;
}) {
  const previous = new Date(today.getFullYear(), today.getMonth() - 1, 1);
  const { data, error, isPending } = useQuery(
    transactionQueries.getTransactionsOptions(
      previous.getFullYear(),
      previous.getMonth(),
    ),
  );
  const gradient = useId();
  const { points, comparisonDay, difference } = monthlySpending(
    transactions,
    data?.[1] ?? [],
    today,
  );
  const month = today.toLocaleString("en-GB", { month: "short" });
  const hasSpending = points.some((point) => point.total > 0);
  return (
    <section
      className="space-y-3 border-t pt-4"
      aria-label="Cumulative spending"
    >
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-medium">Spending so far</h2>
          <p className="text-xs text-muted-foreground">
            {isPending
              ? "Loading comparison…"
              : error || data?.[0]
                ? "Last month’s comparison is unavailable."
                : !data?.[1]?.length
                  ? "No transactions last month to compare with."
                  : `${difference === 0 ? "Same spending as" : `${formatAmount(Math.abs(difference))} NOK ${difference > 0 ? "more" : "less"} than`} last month over the first ${comparisonDay} ${comparisonDay === 1 ? "day" : "days"}.`}
          </p>
        </div>
        <Button asChild size="sm" variant="outline">
          <Link to="/dashboard/analytics">
            Analytics <ArrowUpRight />
          </Link>
        </Button>
      </div>
      {!hasSpending ? (
        <p className="rounded-lg bg-muted/40 py-6 text-center text-sm text-muted-foreground">
          No expenses recorded yet this month.
        </p>
      ) : (
        <div className="h-48 text-xs">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={points}
              margin={{ top: 8, right: 28, left: 4, bottom: 0 }}
            >
              <defs>
                <linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
                  <stop
                    offset="0%"
                    stopColor="var(--primary)"
                    stopOpacity={0.22}
                  />
                  <stop
                    offset="100%"
                    stopColor="var(--primary)"
                    stopOpacity={0.01}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid
                vertical={false}
                stroke="var(--border)"
                strokeDasharray="3 5"
              />
              <XAxis
                interval="preserveStartEnd"
                minTickGap={48}
                dataKey="day"
                tickFormatter={(day) => `${day} ${month}`}
                axisLine={false}
                tickLine={false}
                tickMargin={8}
                stroke="var(--muted-foreground)"
              />
              <YAxis
                width={80}
                axisLine={false}
                tickLine={false}
                stroke="var(--muted-foreground)"
                tickFormatter={(value) => formatAmountNoDecimals(value)}
              />
              <Tooltip
                cursor={{ stroke: "var(--muted-foreground)" }}
                contentStyle={{
                  background: "var(--popover)",
                  border: "1px solid var(--border)",
                  borderRadius: 10,
                }}
                itemStyle={{ color: "var(--popover-foreground)" }}
                labelFormatter={(day) => `${day} ${month}`}
                formatter={(value) => [
                  `${formatAmount(Number(value))} NOK`,
                  "Spent so far",
                ]}
              />
              <Area
                type="linear"
                dataKey="total"
                stroke="var(--primary)"
                strokeWidth={2}
                fill={`url(#${gradient})`}
                isAnimationActive={false}
                dot={points.length === 1 ? { r: 4 } : false}
                activeDot={{ r: 4, stroke: "var(--card)", strokeWidth: 2 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
