import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import type {
  MonthScoreMetricContribution,
  MonthScoreResult,
} from "@/features/analytics/analytics.score";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { formatAmount } from "@/utils/format";

/**
 * The month score (0-100, from cashflow, spending and activity) as a small
 * badge; the drivers and the comparison with usual open on tap.
 */
export function ReportScore({
  score,
  hasBaseline,
}: {
  score: MonthScoreResult;
  hasBaseline: boolean;
}) {
  if (score.status === "insufficient-data") return null;

  const tone =
    score.currentScore >= 70 ? "text-income" : score.currentScore < 50 ? "text-expense" : "";

  return (
    <Popover>
      <PopoverTrigger
        className="flex shrink-0 flex-col items-center rounded-lg border px-2.5 py-1.5 transition-colors outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={`Month score ${score.currentScore} of 100. Show details`}
      >
        <span className={cn("text-xl leading-none font-semibold tabular-nums", tone)}>
          {score.currentScore}
        </span>
        <span className="mt-0.5 text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
          Score
        </span>
      </PopoverTrigger>
      <PopoverContent align="end" className="space-y-1">
        <div className="flex items-baseline gap-1.5">
          <span className={cn("text-2xl font-semibold tabular-nums", tone)}>
            {score.currentScore}
          </span>
          <span className="text-xs text-muted-foreground">/ 100 month score</span>
        </div>
        <p className="text-xs text-muted-foreground">
          From cashflow, spending and activity.
        </p>
        {hasBaseline ? (
          <ScoreDelta delta={score.delta} usual={score.comparisonScore} />
        ) : (
          <p className="text-xs text-muted-foreground">No earlier months to compare with yet.</p>
        )}
        <dl className="space-y-1.5 border-t pt-2 text-xs">
          <Driver label="Strongest" driver={score.positiveDriver} />
          <Driver label="Weakest" driver={score.negativeDriver} />
        </dl>
      </PopoverContent>
    </Popover>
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

function Driver({ label, driver }: { label: string; driver: MonthScoreMetricContribution }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right">
        <span className="font-medium">{driver.label}</span>{" "}
        <span className="text-muted-foreground tabular-nums">{formatDriverValue(driver)}</span>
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
