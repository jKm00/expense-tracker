import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Gift } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import {
  YEAR_IN_REVIEW_BORDER_CLASS,
  YearInReviewBorderStyle,
} from "./year-in-review-border";
import { getAvailableReviewYear } from "../year-in-review.utils";

/** Permanent (non-dismissable) link to Year in Review while it is available. */
export function YearInReviewCard() {
  // Client-only so availability follows the visitor's local date.
  const [year, setYear] = useState<number | null>(null);
  useEffect(() => setYear(getAvailableReviewYear()), []);

  if (year === null) return null;

  return (
    <Link to="/dashboard/year-in-review" className="block">
      <YearInReviewBorderStyle />
      <Card className={YEAR_IN_REVIEW_BORDER_CLASS}>
        <CardContent className="flex items-center gap-4 py-2">
          <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
            <Gift className="size-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">Your {year} Year in Review</p>
            <p className="text-xs text-muted-foreground">
              Replay your year of spending, wrapped
            </p>
          </div>
          <ArrowRight className="size-4 text-muted-foreground" />
        </CardContent>
      </Card>
    </Link>
  );
}
