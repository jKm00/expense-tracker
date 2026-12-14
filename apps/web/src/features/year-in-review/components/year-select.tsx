import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Previous/next year stepper for the year overview. Future years are disabled. */
export function YearSelect({ year }: { year: number }) {
  const currentYear = new Date().getFullYear();
  const isCurrentYear = year >= currentYear;

  return (
    <div className="flex items-center gap-1.5">
      <Button variant="outline" size="icon" className="size-8 shrink-0" asChild>
        <Link
          from="/dashboard/year-overview"
          to="/dashboard/year-overview"
          search={(prev) => ({ ...prev, year: year - 1, item: undefined })}
          aria-label="Previous year"
        >
          <ChevronLeft className="size-3.5" />
        </Link>
      </Button>
      <span className="min-w-14 text-center text-sm font-semibold tabular-nums">{year}</span>
      {isCurrentYear ? (
        <Button
          variant="outline"
          size="icon"
          className="size-8 shrink-0"
          disabled
          aria-label="Next year"
        >
          <ChevronRight className="size-3.5" />
        </Button>
      ) : (
        <Button variant="outline" size="icon" className="size-8 shrink-0" asChild>
          <Link
            from="/dashboard/year-overview"
          to="/dashboard/year-overview"
            search={(prev) => ({ ...prev, year: year + 1, item: undefined })}
            aria-label="Next year"
          >
            <ChevronRight className="size-3.5" />
          </Link>
        </Button>
      )}
      {!isCurrentYear && (
        <Button variant="ghost" size="sm" className="ml-1 h-8 text-xs text-muted-foreground" asChild>
          <Link
            from="/dashboard/year-overview"
          to="/dashboard/year-overview"
            search={(prev) => ({ ...prev, year: undefined, item: undefined })}
          >
            This year
          </Link>
        </Button>
      )}
    </div>
  );
}
