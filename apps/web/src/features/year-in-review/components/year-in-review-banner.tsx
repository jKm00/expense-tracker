import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Gift, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  YEAR_IN_REVIEW_BORDER_CLASS,
  YearInReviewBorderStyle,
} from "./year-in-review-border";
import { BANNER_DISMISSED_YEAR_KEY, getAvailableReviewYear } from "../year-in-review.utils";

/** Dismissable home-page banner, shown during the Year in Review window. */
export function YearInReviewBanner() {
  // Decided on the client only: availability uses the visitor's local date and
  // dismissal lives in localStorage, so rendering on the server would flash.
  const [year, setYear] = useState<number | null>(null);

  useEffect(() => {
    const available = getAvailableReviewYear();
    if (available === null) return;
    const dismissedYear = window.localStorage.getItem(BANNER_DISMISSED_YEAR_KEY);
    if (dismissedYear === String(available)) return;
    setYear(available);
  }, []);

  if (year === null) return null;

  function dismiss() {
    if (year === null) return;
    window.localStorage.setItem(BANNER_DISMISSED_YEAR_KEY, String(year));
    setYear(null);
  }

  return (
    <Card className={cn("relative overflow-hidden py-0", YEAR_IN_REVIEW_BORDER_CLASS)}>
      <YearInReviewBorderStyle />
      <div className="pointer-events-none absolute -top-16 -right-12 size-40 rounded-full bg-primary/10 blur-3xl" />

      <div className="relative flex items-center gap-3 p-4">
        <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
          <Gift className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-heading text-sm font-semibold tracking-tight">
            Your {year} Wrapped is here
          </p>
          <p className="text-xs text-muted-foreground">
            See where your money went this year.
          </p>
        </div>
        <Button asChild size="sm">
          <Link to="/dashboard/year-in-review">View</Link>
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={dismiss}
          aria-label="Dismiss"
          className="text-muted-foreground"
        >
          <X />
        </Button>
      </div>
    </Card>
  );
}
