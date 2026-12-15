import { useState } from "react";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import dayjs from "dayjs";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const periods = [
  { period: "month", label: "Month" },
  { period: "year", label: "Year" },
] as const;

function usePeriod() {
  const {
    period = "month",
    year = dayjs().year(),
    month = dayjs().month(),
  } = useSearch({ from: "/_app/dashboard/analytics" });
  const isMonth = period === "month";
  const date = dayjs(new Date(year, isMonth ? month : 0, 1));
  const today = dayjs();
  const label = isMonth
    ? date.year() === today.year()
      ? date.format("MMMM")
      : date.format("MMM YYYY")
    : String(year);

  return { period, isMonth, date, today, label, isCurrent: date.isSame(today, period) };
}

/**
 * Month/year toggle and a stepper for the selected period. Inline when the
 * header has room; otherwise one button shows the period and opens them in a sheet.
 */
export function ReportPeriodPicker() {
  const { label } = usePeriod();
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className="@max-2xl/header:hidden">
        <PeriodControls />
      </div>
      <Button
        variant="outline"
        size="sm"
        className="h-8 shrink-0 gap-1.5 @2xl/header:hidden"
        onClick={() => setOpen(true)}
        aria-label={`Period: ${label}. Change period`}
      >
        <CalendarDays className="size-3.5" />
        {label}
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="rounded-t-2xl pb-6 outline-none">
          <SheetHeader className="pr-12 text-left">
            <SheetTitle>Period</SheetTitle>
            <SheetDescription>Pick a month or a whole year to report on.</SheetDescription>
          </SheetHeader>
          <div className="px-4">
            <PeriodControls stacked />
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

function PeriodControls({ stacked = false }: { stacked?: boolean }) {
  const { period, isMonth, date, today, label, isCurrent } = usePeriod();
  const navigate = useNavigate();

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
    <div className={cn("flex items-center gap-2", stacked && "flex-col items-stretch gap-3")}>
      <nav
        aria-label="Report period"
        className={cn(
          "inline-flex h-8 shrink-0 items-center gap-0.5 rounded-lg bg-muted p-0.5",
          stacked && "h-9",
        )}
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
                "inline-flex h-7 items-center justify-center rounded-md px-3 text-xs font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
                stacked && "h-8 flex-1 text-sm",
                isActive && "bg-background text-foreground shadow-sm",
              )}
            >
              {p.label}
            </Link>
          );
        })}
      </nav>

      <div className={cn("flex items-center gap-1", stacked && "justify-between")}>
        <Button
          variant="outline"
          size="icon"
          className={cn("size-8 shrink-0", stacked && "size-9")}
          aria-label={isMonth ? "Previous month" : "Previous year"}
          onClick={() => go(date.subtract(1, period))}
        >
          <ChevronLeft className="size-3.5" />
        </Button>
        <span
          className={cn(
            "min-w-24 text-center text-sm font-semibold tabular-nums",
            stacked && "flex-1 text-base",
          )}
          aria-live="polite"
        >
          {label}
        </span>
        <Button
          variant="outline"
          size="icon"
          className={cn("size-8 shrink-0", stacked && "size-9")}
          aria-label={isMonth ? "Next month" : "Next year"}
          disabled={isCurrent || date.isAfter(today, period)}
          onClick={() => go(date.add(1, period))}
        >
          <ChevronRight className="size-3.5" />
        </Button>
        {!isCurrent && !stacked && (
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
      {stacked && (
        // Always rendered, only hidden, so the sheet keeps its height.
        <Button
          variant="ghost"
          size="sm"
          className={cn("text-muted-foreground", isCurrent && "invisible")}
          aria-hidden={isCurrent}
          tabIndex={isCurrent ? -1 : undefined}
          onClick={() => go(today)}
        >
          Back to {isMonth ? "this month" : "this year"}
        </Button>
      )}
    </div>
  );
}
