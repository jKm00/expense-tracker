import { useState } from "react";
import { ArrowDownRight, ArrowUpRight, ChevronRight, Scale } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { formatAmountNoDecimals } from "@/utils/format";
import type { Report, ReportChange, ReportItemKind } from "../report.models";
import { formatMoney } from "../report.utils";
import { useOpenExplorerItem } from "./report-explorer";

/**
 * On mobile, rows shown before "show all". The wide layout's rail is as narrow
 * but has the height, so it shows every row (the `/rail` overrides below).
 */
const MOBILE_VISIBLE = 3;

const lists = [
  { kind: "tags", label: "Categories" },
  { kind: "products", label: "Products" },
] as const;

/** Tags and products that moved noticeably from usual. A row opens it in the explorer. */
export function ReportChanges({ report }: { report: Report }) {
  const [mobileList, setMobileList] = useState<"tags" | "products">("tags");
  const [showAll, setShowAll] = useState(false);
  const openExplorerItem = useOpenExplorerItem();
  const isMonth = report.month !== null;
  const hasChanges = report.categoryChanges.length > 0 || report.productChanges.length > 0;
  const changesOf = (kind: "tags" | "products") =>
    kind === "tags" ? report.categoryChanges : report.productChanges;

  // Nothing to compare with yet: the headline already says so.
  if (report.baseline === null) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>What changed</CardTitle>
        <CardDescription>
          {!isMonth
            ? report.isCurrent
              ? `Compared with ${report.year - 1} up to the same date`
              : `Compared with ${report.year - 1}`
            : report.isCurrent
              ? "Compared with the same days in earlier months"
              : "Compared with your usual month"}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!hasChanges ? (
          <EmptyNote>Steady. Nothing moved more than a little from usual.</EmptyNote>
        ) : (
          <>
            <div
              role="tablist"
              aria-label="Changes in"
              className="mb-3 inline-flex h-8 items-center gap-0.5 rounded-lg bg-muted p-0.5 @2xl/report:hidden"
            >
              {lists.map((list) => (
                <button
                  key={list.kind}
                  type="button"
                  role="tab"
                  aria-selected={mobileList === list.kind}
                  onClick={() => setMobileList(list.kind)}
                  className={cn(
                    "inline-flex h-7 items-center gap-1.5 rounded-md px-3 text-xs font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
                    mobileList === list.kind && "bg-background text-foreground shadow-sm",
                  )}
                >
                  {list.label}
                  <span className="tabular-nums opacity-60">{changesOf(list.kind).length}</span>
                </button>
              ))}
            </div>
            <div className="grid gap-5 @2xl/report:grid-cols-2">
              {lists.map((list) => (
                <ChangeList
                  key={list.kind}
                  title={list.label}
                  changes={changesOf(list.kind)}
                  showAll={showAll}
                  onShowAll={() => setShowAll(true)}
                  className={cn(mobileList !== list.kind && "@max-2xl/report:hidden")}
                  onSelect={(key) => openExplorerItem(list.kind as ReportItemKind, key)}
                />
              ))}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function ChangeList({
  title,
  changes,
  showAll,
  onShowAll,
  onSelect,
  className,
}: {
  title: string;
  changes: ReportChange[];
  showAll: boolean;
  onShowAll: () => void;
  onSelect: (key: string) => void;
  className?: string;
}) {
  const hidden = changes.length - MOBILE_VISIBLE;

  return (
    <div className={cn("space-y-1", className)}>
      <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase @max-2xl/report:hidden">
        {title}
      </p>
      {changes.length === 0 ? (
        <p className="py-2 text-sm text-muted-foreground">No big moves.</p>
      ) : (
        <ul>
          {changes.map((item, index) => {
            const isUp = item.change > 0;
            const Icon = isUp ? ArrowUpRight : ArrowDownRight;
            return (
              <li
                key={item.key}
                className={cn(
                  !showAll && index >= MOBILE_VISIBLE && "@max-2xl/report:hidden @min-[1px]/rail:block!",
                )}
              >
                <button
                  type="button"
                  onClick={() => onSelect(item.key)}
                  className="group -mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span
                    className={cn(
                      "grid size-7 shrink-0 place-items-center rounded-md",
                      isUp ? "bg-expense/10 text-expense" : "bg-income/10 text-income",
                    )}
                  >
                    <Icon className="size-3.5" />
                    <span className="sr-only">{isUp ? "Up" : "Down"}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{item.name}</span>
                    <span className="block text-xs text-muted-foreground">
                      {formatMoney(item.amount)}, usually {formatMoney(item.baselineAmount)}
                    </span>
                  </span>
                  <span
                    className={cn(
                      "shrink-0 font-mono text-sm font-medium tabular-nums",
                      isUp ? "text-expense" : "text-income",
                    )}
                  >
                    {formatAmountNoDecimals(item.change, { sign: true })}
                  </span>
                  <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/50 group-hover:text-muted-foreground" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {hidden > 0 && !showAll && (
        <button
          type="button"
          onClick={onShowAll}
          className="pt-1 text-xs font-medium text-primary hover:underline @2xl/report:hidden @min-[1px]/rail:hidden"
        >
          Show {hidden} more
        </button>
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
