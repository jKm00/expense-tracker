import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Route } from "@/routes/_app/dashboard/analytics";
import { useNavigate } from "@tanstack/react-router";
import { ArrowLeftRight } from "lucide-react";
import {
  AVERAGE_COMPARISON_MONTHS,
  type AnalyticsComparison,
} from "@/features/analytics/analytics.utils";

export function CompareSelect({ className }: { className?: string }) {
  const { comparison } = Route.useSearch();
  const navigate = useNavigate();

  const value: AnalyticsComparison = comparison ?? "average";

  function handleValueChange(value: AnalyticsComparison) {
    navigate({
      to: "/dashboard/analytics",
      search: (prev) => ({
        ...prev,
        // The average is the default, so it keeps the URL clean.
        comparison: value === "average" ? undefined : value,
        // A comparison day may not exist in the new comparison.
        focus: prev.focus?.startsWith("compare-day:") ? undefined : prev.focus,
      }),
    });
  }

  return (
    <Select value={value} onValueChange={handleValueChange}>
      <SelectTrigger className={className}>
        <ArrowLeftRight className="size-3.5 text-muted-foreground" />
        <SelectValue placeholder="Compare to..." />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          <SelectLabel>Comparison</SelectLabel>
          <SelectItem value="average">
            Last {AVERAGE_COMPARISON_MONTHS} months (avg)
          </SelectItem>
          <SelectItem value="month">Last month</SelectItem>
          <SelectItem value="year">Last year</SelectItem>
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}
