import type { ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { MonthlyReport } from "../monthly-report.models";
import { MonthlyReportScore } from "./monthly-report-score";
import {
  STEADY_PERCENT,
  formatMoney,
  formatMonth,
  ordinal,
  percentChange,
} from "../monthly-report.utils";

/** The headline: what was spent, how that compares with usual, and the key numbers. */
export function MonthlyReportSummary({ report }: { report: MonthlyReport }) {
  const { totals, baseline } = report;
  const monthLabel = formatMonth(report.year, report.month);
  const change = percentChange(totals.expenses, baseline?.expenses);

  return (
    <Card>
      <CardContent className="grid gap-6 @3xl/report:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="space-y-5">
          <div className="space-y-2">
            <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
              {report.isCurrentMonth
                ? `${monthLabel} so far · day ${report.daysElapsed} of ${report.daysInMonth}`
                : `${monthLabel} in review`}
            </p>
            <h2 className="font-heading text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
              {report.isCurrentMonth ? "You've spent " : "You spent "}
              <span className="text-primary tabular-nums">{formatMoney(totals.expenses)}</span>
              {report.isCurrentMonth ? " so far" : ` in ${monthLabel}`}
            </h2>
            <p className="max-w-2xl text-sm text-muted-foreground text-pretty">
              {getComparisonSentence(report, change)}
              {report.projectedExpenses !== null && (
                <>
                  {" "}
                  If the rest of the month goes as usual, you'll end around{" "}
                  <Highlight>{formatMoney(report.projectedExpenses)}</Highlight>
                  .
                </>
              )}
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <Stat
              label="Income"
              value={formatMoney(totals.income)}
              change={percentChange(totals.income, baseline?.income)}
              favorable="up"
            />
            <Stat
              label={totals.net >= 0 ? "Saved" : "Overspent"}
              value={formatMoney(Math.abs(totals.net))}
              detail={
                totals.savingsRate === null
                  ? "No income logged"
                  : totals.net >= 0
                    ? `${Math.round(totals.savingsRate)}% of income`
                    : `${Math.round(-totals.savingsRate)}% more than you earned`
              }
              valueClassName={totals.net >= 0 ? "text-income" : "text-expense"}
            />
            <Stat
              label="Fixed costs"
              value={formatMoney(totals.fixedExpenses)}
              detail={
                totals.expenses === 0
                  ? undefined
                  : `${Math.round((totals.fixedExpenses / totals.expenses) * 100)}% of spending, from recurring`
              }
            />
          </div>
        </div>
        <MonthlyReportScore report={report} />
      </CardContent>
    </Card>
  );
}

function getComparisonSentence(report: MonthlyReport, change: number | null): ReactNode {
  if (report.baseline === null) {
    return "This is your first month with data, so there's nothing to compare with yet.";
  }

  const usual =
    report.baselineMonthCount === 1
      ? "the month before"
      : `your average over the last ${report.baselineMonthCount} months`;
  const byDay = report.isCurrentMonth ? (
    <>
      {" "}by the <Highlight>{ordinal(report.daysElapsed)}</Highlight>
    </>
  ) : null;
  const usualAmount = <Highlight>{formatMoney(report.baseline.expenses)}</Highlight>;

  if (change === null) {
    return <>You usually don't spend anything{byDay}, going by {usual}.</>;
  }
  if (Math.abs(change) < STEADY_PERCENT) {
    return (
      <>
        That's about what you usually spend{byDay} ({usualAmount}, {usual}).
      </>
    );
  }
  // Spending less than usual is good news, more is a warning.
  return (
    <>
      That's{" "}
      <Highlight className={change > 0 ? "text-expense" : "text-income"}>
        {Math.round(Math.abs(change))}% {change > 0 ? "more" : "less"}
      </Highlight>{" "}
      than usual{byDay}: {usualAmount}, {usual}.
    </>
  );
}

function Highlight({ className, children }: { className?: string; children: ReactNode }) {
  return <span className={cn("font-medium text-foreground", className)}>{children}</span>;
}

function Stat({
  label,
  value,
  detail,
  change,
  favorable,
  valueClassName,
}: {
  label: string;
  value: string;
  detail?: string;
  change?: number | null;
  favorable?: "up" | "down";
  valueClassName?: string;
}) {
  return (
    <div className="rounded-lg border px-3 py-2.5">
      <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
        {label}
      </p>
      <p className={cn("mt-0.5 text-lg font-semibold tracking-tight", valueClassName)}>
        {value}
      </p>
      {change !== undefined && change !== null ? (
        <ChangeLabel change={change} favorable={favorable ?? "down"} />
      ) : (
        detail && <p className="text-xs text-muted-foreground">{detail}</p>
      )}
    </div>
  );
}

function ChangeLabel({
  change,
  favorable,
}: {
  change: number;
  favorable: "up" | "down";
}) {
  const isSteady = Math.abs(change) < STEADY_PERCENT;
  const isGood = (change > 0) === (favorable === "up");
  const Icon = isSteady ? Minus : change > 0 ? ArrowUpRight : ArrowDownRight;

  return (
    <p
      className={cn(
        "flex items-center gap-0.5 text-xs",
        isSteady ? "text-muted-foreground" : isGood ? "text-income" : "text-expense",
      )}
    >
      <Icon className="size-3.5" />
      {isSteady
        ? "About as usual"
        : `${Math.round(Math.abs(change))}% ${change > 0 ? "above" : "below"} usual`}
    </p>
  );
}
