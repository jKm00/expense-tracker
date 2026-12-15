import type { ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { Report } from "../report.models";
import {
  STEADY_PERCENT,
  formatMoney,
  formatMonth,
  ordinal,
  percentChange,
} from "../report.utils";
import { ReportScore } from "./report-score";

/** What was spent, against usual, and three numbers. Kept short so mobile sees more than this. */
export function ReportHeadline({ report }: { report: Report }) {
  const { totals, baseline } = report;
  const change = percentChange(totals.expenses, baseline?.expenses);
  const periodLabel =
    report.month === null ? String(report.year) : formatMonth(report.year, report.month);

  return (
    <Card size="sm">
      <CardContent className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
              {report.isCurrent ? `${periodLabel} so far` : periodLabel}
            </p>
            <p className="font-heading text-2xl leading-tight font-semibold tracking-tight tabular-nums md:text-3xl">
              {formatMoney(totals.expenses)}
              <span className="ml-2 align-middle text-sm font-normal tracking-normal text-muted-foreground">
                spent
              </span>
            </p>
            {/* A phone gets the gist; the full comparison needs the room. */}
            <p className="text-sm text-muted-foreground text-pretty @max-xl/report:hidden">
              {getComparison(report, change)}
            </p>
            <p className="text-sm text-muted-foreground @xl/report:hidden">
              {getShortComparison(report, change)}
            </p>
          </div>
          {report.score && <ReportScore score={report.score} hasBaseline={baseline !== null} />}
        </div>

        <dl className="grid grid-cols-3 gap-2 md:gap-3">
          <Stat
            label="Income"
            value={formatMoney(totals.income)}
            detail={<ChangeLabel change={percentChange(totals.income, baseline?.income)} favorable="up" />}
          />
          <Stat
            label={totals.net >= 0 ? "Saved" : "Overspent"}
            value={formatMoney(Math.abs(totals.net))}
            valueClassName={totals.net >= 0 ? "text-income" : "text-expense"}
            detail={
              totals.savingsRate === null
                ? "No income"
                : `${Math.round(Math.abs(totals.savingsRate))}% ${totals.net >= 0 ? "of income" : "over income"}`
            }
          />
          <Stat
            label="Fixed"
            value={formatMoney(totals.fixedExpenses)}
            detail={
              totals.expenses === 0
                ? undefined
                : `${Math.round((totals.fixedExpenses / totals.expenses) * 100)}% of spending`
            }
          />
        </dl>
      </CardContent>
    </Card>
  );
}

function getComparison(report: Report, change: number | null): ReactNode {
  const isMonth = report.month !== null;
  if (report.baseline === null) {
    return isMonth
      ? "Your first month with data, so nothing to compare with yet."
      : "Your first year with data, so nothing to compare with yet.";
  }

  const usual = isMonth
    ? report.baselineMonthCount === 1
      ? "last month"
      : `your ${report.baselineMonthCount}-month average`
    : `${report.year - 1}`;
  const byWhen = report.isCurrent && isMonth ? ` by the ${ordinal(report.daysElapsed)}` : report.isCurrent ? " by this date" : "";
  const projection =
    report.projectedExpenses !== null ? (
      <> On track for <Strong>{formatMoney(report.projectedExpenses)}</Strong>.</>
    ) : null;

  if (change === null) {
    return <>Nothing spent{byWhen} in {usual}.{projection}</>;
  }
  if (Math.abs(change) < STEADY_PERCENT) {
    return <>About the same as {usual}{byWhen}.{projection}</>;
  }
  // Spending less than usual is good news, more is a warning.
  return (
    <>
      <Strong className={change > 0 ? "text-expense" : "text-income"}>
        {Math.round(Math.abs(change))}% {change > 0 ? "more" : "less"}
      </Strong>{" "}
      than {usual}{byWhen} ({formatMoney(report.baseline.expenses)}).{projection}
    </>
  );
}

function getShortComparison(report: Report, change: number | null): ReactNode {
  if (report.baseline === null) return "Nothing to compare with yet";
  if (change === null || Math.abs(change) < STEADY_PERCENT) return "About as usual";
  return (
    <>
      <Strong className={change > 0 ? "text-expense" : "text-income"}>
        {Math.round(Math.abs(change))}% {change > 0 ? "more" : "less"}
      </Strong>{" "}
      than usual
    </>
  );
}

function Strong({ className, children }: { className?: string; children: ReactNode }) {
  return <span className={cn("font-medium text-foreground", className)}>{children}</span>;
}

function Stat({
  label,
  value,
  detail,
  valueClassName,
}: {
  label: string;
  value: string;
  detail?: ReactNode;
  valueClassName?: string;
}) {
  return (
    <div className="min-w-0 rounded-lg border px-2.5 py-2 md:px-3 md:py-2.5">
      <dt className="truncate text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
        {label}
      </dt>
      <dd>
        <p
          className={cn(
            "truncate text-sm font-semibold tracking-tight tabular-nums md:text-lg",
            valueClassName,
          )}
        >
          {value}
        </p>
        {detail && <div className="truncate text-[11px] text-muted-foreground md:text-xs">{detail}</div>}
      </dd>
    </div>
  );
}

function ChangeLabel({ change, favorable }: { change: number | null; favorable: "up" | "down" }) {
  if (change === null) return null;
  const isSteady = Math.abs(change) < STEADY_PERCENT;
  const isGood = (change > 0) === (favorable === "up");
  const Icon = isSteady ? Minus : change > 0 ? ArrowUpRight : ArrowDownRight;

  return (
    <span
      className={cn(
        "flex items-center gap-0.5",
        isSteady ? "text-muted-foreground" : isGood ? "text-income" : "text-expense",
      )}
    >
      <Icon className="size-3.5 shrink-0" />
      <span className="truncate">
        {isSteady ? "As usual" : `${Math.round(Math.abs(change))}% vs usual`}
      </span>
    </span>
  );
}
