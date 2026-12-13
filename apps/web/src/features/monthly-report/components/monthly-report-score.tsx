import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import type { MonthScoreMetricContribution } from "@/features/analytics/analytics.score";
import { cn } from "@/lib/utils";
import { formatAmount } from "@/utils/format";
import { MonthlyReport } from "../monthly-report.models";

/**
 * The month score (0-100, from cashflow, spending and activity), compared
 * with the average score of the months the report uses as "usual".
 */
export function MonthlyReportScore({ report }: { report: MonthlyReport }) {
  const { score } = report;

  return (
    <section
      aria-label="Month score"
      className="space-y-3 border-t pt-5 @3xl/report:border-t-0 @3xl/report:border-l @3xl/report:pt-0 @3xl/report:pl-6"
    >
      <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
        Month score
      </p>

      {score.status === "insufficient-data" ? (
        <p className="text-sm text-muted-foreground">{score.reason}</p>
      ) : (
        <>
          <div className="flex items-baseline gap-2">
            <p
              className={cn(
                "text-4xl leading-none font-semibold tracking-tight tabular-nums",
                score.currentScore >= 70 && "text-income",
                score.currentScore < 50 && "text-expense",
              )}
            >
              {score.currentScore}
            </p>
            <p className="text-xs text-muted-foreground">/ 100</p>
          </div>
          {report.baseline === null ? (
            <p className="text-xs text-muted-foreground">
              No earlier months to compare with yet.
            </p>
          ) : (
            <ScoreDelta delta={score.delta} usual={score.comparisonScore} />
          )}
          <dl className="space-y-2 text-xs">
            <Driver label="Strongest" driver={score.positiveDriver} />
            <Driver label="Weakest" driver={score.negativeDriver} />
          </dl>
        </>
      )}
    </section>
  );
}

function ScoreDelta({ delta, usual }: { delta: number; usual: number }) {
  const Icon = delta > 0 ? ArrowUpRight : delta < 0 ? ArrowDownRight : Minus;

  return (
    <p
      className={cn(
        "flex items-center gap-1 text-xs font-medium",
        delta > 0 ? "text-income" : delta < 0 ? "text-expense" : "text-muted-foreground",
      )}
    >
      <Icon className="size-3.5" />
      {delta === 0
        ? `Same as usual (${usual})`
        : `${delta > 0 ? "+" : ""}${delta} pts vs usual (${usual})`}
    </p>
  );
}

function Driver({
  label,
  driver,
}: {
  label: string;
  driver: MonthScoreMetricContribution;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right">
        <span className="font-medium">{driver.label}</span>{" "}
        <span className="text-muted-foreground tabular-nums">
          {formatDriverValue(driver)}
        </span>
      </dd>
    </div>
  );
}

function formatDriverValue(driver: MonthScoreMetricContribution) {
  switch (driver.valueType) {
    case "money":
      return `${formatAmount(driver.currentValue, { decimals: 0 })} NOK`;
    case "percent":
      return `${(driver.currentValue * 100).toFixed(1)}%`;
    case "rate":
      return driver.key === "activeDayRate"
        ? `${(driver.currentValue * 100).toFixed(0)}% of days`
        : `${driver.currentValue.toFixed(1)}/day`;
    default:
      return driver.currentValue.toFixed(1);
  }
}
