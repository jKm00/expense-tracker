import { ArrowDownRight, ArrowUpRight, ChevronRight, Scale } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { MonthlyReport, MonthlyReportChange } from "../monthly-report.models";
import { formatAmountNoDecimals } from "@/utils/format";
import { STEADY_PERCENT, formatMoney, percentChange } from "../monthly-report.utils";
import { ExploreLink } from "./explore-link";

const rowClassName =
  "group flex items-center gap-3 rounded-lg px-2 py-2 -mx-2 transition-colors hover:bg-muted/60 outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Where the money went: the biggest tags and their share of spending. */
export function MonthlyReportCategories({ report }: { report: MonthlyReport }) {
  const categories = report.topCategories;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Where it went</CardTitle>
        <CardDescription>Your biggest categories this month</CardDescription>
      </CardHeader>
      <CardContent className="space-y-1">
        {categories.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No categorized spending to show.
          </p>
        ) : (
          categories.map((category) => {
            const change = percentChange(category.amount, category.baselineAmount);
            return (
              <ExploreLink
                key={category.id}
                focus={{ type: "tag", id: category.id }}
                className={cn(rowClassName, "flex-col items-stretch gap-1.5")}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="truncate text-sm font-medium">{category.name}</span>
                  <span className="flex shrink-0 items-center gap-1 font-mono text-sm tabular-nums">
                    {formatMoney(category.amount)}
                    <ChevronRight className="size-3.5 text-muted-foreground/50 group-hover:text-muted-foreground" />
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary/70"
                    style={{ width: `${Math.min(100, category.share)}%` }}
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  {Math.round(category.share)}% of spending
                  {category.baselineAmount !== null &&
                    (category.baselineAmount === 0
                      ? " · usually nothing"
                      : change !== null && Math.abs(change) >= STEADY_PERCENT
                        ? ` · ${Math.round(Math.abs(change))}% ${change > 0 ? "more" : "less"} than usual`
                        : " · as usual")}
                </p>
              </ExploreLink>
            );
          })
        )}
      </CardContent>
      <CardFooter className="border-t py-3">
        <ExploreLink className="text-xs font-medium text-primary hover:underline">
          See every category and product in Explore
        </ExploreLink>
      </CardFooter>
    </Card>
  );
}

/** What moved: tags and products that differ noticeably from usual. */
export function MonthlyReportChanges({ report }: { report: MonthlyReport }) {
  const hasBaseline = report.baseline !== null;
  const hasChanges =
    report.categoryChanges.length > 0 || report.productChanges.length > 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle>What changed</CardTitle>
        <CardDescription>
          {report.isCurrentMonth
            ? `Compared with the same days in earlier months`
            : `Compared with your usual month`}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!hasBaseline ? (
          <EmptyNote>
            Changes show up once you have a month of history to compare with.
          </EmptyNote>
        ) : !hasChanges ? (
          <EmptyNote>
            Steady month. Nothing moved more than a little from usual.
          </EmptyNote>
        ) : (
          <div className="grid gap-5 @2xl/report:grid-cols-2">
            <ChangeList
              title="Categories"
              changes={report.categoryChanges}
              type="tag"
            />
            <ChangeList
              title="Products"
              changes={report.productChanges}
              type="product"
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function ChangeList({
  title,
  changes,
  type,
}: {
  title: string;
  changes: MonthlyReportChange[];
  type: "tag" | "product";
}) {
  return (
    <div className="space-y-1">
      <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
        {title}
      </p>
      {changes.length === 0 ? (
        <p className="py-2 text-sm text-muted-foreground">No big moves.</p>
      ) : (
        changes.map((item) => {
          const isUp = item.change > 0;
          const Icon = isUp ? ArrowUpRight : ArrowDownRight;
          return (
            <ExploreLink
              key={item.id}
              focus={{ type, id: item.id }}
              className={rowClassName}
            >
              <div
                className={cn(
                  "grid size-7 shrink-0 place-items-center rounded-md",
                  isUp ? "bg-expense/10 text-expense" : "bg-income/10 text-income",
                )}
              >
                <Icon className="size-3.5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{item.name}</p>
                <p className="text-xs text-muted-foreground">
                  {formatMoney(item.amount)}, usually{" "}
                  {formatMoney(item.baselineAmount)}
                </p>
              </div>
              <span
                className={cn(
                  "shrink-0 font-mono text-sm font-medium tabular-nums",
                  isUp ? "text-expense" : "text-income",
                )}
              >
                {formatAmountNoDecimals(item.change, { sign: true })}
              </span>
              <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/50 group-hover:text-muted-foreground" />
            </ExploreLink>
          );
        })
      )}
    </div>
  );
}

function EmptyNote({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-dashed px-3 py-4 text-sm text-muted-foreground">
      <Scale className="size-4 shrink-0" />
      {children}
    </div>
  );
}
