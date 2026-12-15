import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import dayjs from "dayjs";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const periods = [
  { period: "month", label: "Month" },
  { period: "year", label: "Year" },
] as const;

/** Month/year toggle and a stepper for the selected period. Future periods are disabled. */
export function ReportPeriodPicker() {
  const {
    period = "month",
    year = dayjs().year(),
    month = dayjs().month(),
  } = useSearch({ from: "/_app/dashboard/analytics" });
  const navigate = useNavigate();
  const isMonth = period === "month";
  const date = dayjs(new Date(year, isMonth ? month : 0, 1));
  const today = dayjs();
  const isCurrent = date.isSame(today, period);
  const label = isMonth
    ? date.year() === today.year()
      ? date.format("MMMM")
      : date.format("MMM YYYY")
    : String(year);

  function go(next: dayjs.Dayjs) {
    void navigate({
      from: "/dashboard/analytics",
      to: "/dashboard/analytics",
      // Keep the explorer tab, but the selected item may not exist in the new period.
      search: (prev) => ({ ...prev, year: next.year(), month: next.month(), item: undefined }),
      resetScroll: false,
    });
  }

  return (
    <div className="flex items-center gap-2">
      <nav
        aria-label="Report period"
        className="inline-flex h-8 shrink-0 items-center gap-0.5 rounded-lg bg-muted p-0.5"
      >
        {periods.map((p) => {
          const isActive = p.period === period;
          return (
            <Link
              key={p.period}
              from="/dashboard/analytics"
              to="/dashboard/analytics"
              search={(prev) => ({
                ...prev,
                period: p.period === "month" ? undefined : p.period,
                item: undefined,
              })}
              resetScroll={false}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "inline-flex h-7 items-center rounded-md px-3 text-xs font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
                isActive && "bg-background text-foreground shadow-sm",
              )}
            >
              {p.label}
            </Link>
          );
        })}
      </nav>

      <div className="ml-auto flex items-center gap-1">
        <Button
          variant="outline"
          size="icon"
          className="size-8 shrink-0"
          aria-label={isMonth ? "Previous month" : "Previous year"}
          onClick={() => go(date.subtract(1, period))}
        >
          <ChevronLeft className="size-3.5" />
        </Button>
        <span
          className="min-w-24 text-center text-sm font-semibold tabular-nums"
          aria-live="polite"
        >
          {label}
        </span>
        <Button
          variant="outline"
          size="icon"
          className="size-8 shrink-0"
          aria-label={isMonth ? "Next month" : "Next year"}
          disabled={isCurrent || date.isAfter(today, period)}
          onClick={() => go(date.add(1, period))}
        >
          <ChevronRight className="size-3.5" />
        </Button>
        {!isCurrent && (
          <Button
            variant="ghost"
            size="sm"
            className="h-8 px-2 text-xs text-muted-foreground"
            onClick={() => go(today)}
          >
            {isMonth ? "This month" : "This year"}
          </Button>
        )}
      </div>
    </div>
  );
}
