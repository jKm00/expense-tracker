import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import dayjs from "dayjs";
import {
  ChevronDown,
  ChevronRight,
  Flame,
  type LucideIcon,
  Receipt,
  Repeat,
  Sparkles,
  Tag,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { Report, ReportInsight } from "../report.models";
import { UNTAGGED_KEY, formatMoney } from "../report.utils";
import { ReportPurchasesSheet, type PurchasesTarget } from "./report-purchases-sheet";
import { useOpenExplorerItem } from "./report-explorer";

/** On mobile only the first ones show; the rest are one tap away. */
const MOBILE_VISIBLE = 2;

const rowClassName =
  "group flex w-full items-start gap-3 px-4 py-3 text-left transition-colors outline-none hover:bg-muted/60 focus-visible:bg-muted/60";

/** Things worth acting on. Hidden when there are none. */
export function ReportInsights({ report }: { report: Report }) {
  const [showAll, setShowAll] = useState(false);
  const [sheetTarget, setSheetTarget] = useState<PurchasesTarget | null>(null);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const openExplorerItem = useOpenExplorerItem();

  if (report.insights.length === 0) return null;

  const hidden = report.insights.length - MOBILE_VISIBLE;

  function openDay(date: string, amount: number) {
    const day = dayjs(date);
    setSheetTarget({
      year: day.year(),
      month: day.month(),
      day: day.date(),
      title: "Spending",
      amount,
    });
    setIsSheetOpen(true);
  }

  return (
    <Card className="gap-0 overflow-hidden border-primary/25 bg-primary/[0.03] py-0" aria-labelledby="insights-title">
      <div className="flex items-center gap-2 border-b border-primary/15 px-4 py-2.5">
        <Sparkles className="size-4 text-primary" />
        <h2 id="insights-title" className="text-sm font-medium">
          Worth a look
        </h2>
        <span className="text-xs text-muted-foreground tabular-nums">
          {report.insights.length}
        </span>
      </div>
      <ul className="divide-y divide-primary/10 @3xl/report:grid @3xl/report:grid-cols-2 @3xl/report:divide-y-0">
        {report.insights.map((insight, index) => (
          <li
            key={getKey(insight)}
            className={cn(
              "@3xl/report:border-b @3xl/report:border-primary/10 @3xl/report:odd:border-r",
              !showAll && index >= MOBILE_VISIBLE && "max-md:hidden",
            )}
          >
            <InsightRow
              insight={insight}
              onOpenDay={openDay}
              onOpenItem={openExplorerItem}
            />
          </li>
        ))}
      </ul>
      {hidden > 0 && !showAll && (
        <button
          type="button"
          onClick={() => setShowAll(true)}
          className="flex w-full items-center justify-center gap-1 border-t border-primary/15 py-2.5 text-xs font-medium text-primary outline-none focus-visible:bg-muted/60 md:hidden"
        >
          Show {hidden} more
          <ChevronDown className="size-3.5" />
        </button>
      )}
      <ReportPurchasesSheet
        target={sheetTarget}
        open={isSheetOpen}
        onOpenChange={setIsSheetOpen}
      />
    </Card>
  );
}

function getKey(insight: ReportInsight) {
  switch (insight.kind) {
    case "large-purchase":
      return `${insight.kind}-${insight.transactionId}`;
    case "new-product":
      return `${insight.kind}-${insight.key}`;
    case "new-recurring":
      return `${insight.kind}-${insight.recurringId}`;
    default:
      return insight.kind;
  }
}

function InsightRow({
  insight,
  onOpenDay,
  onOpenItem,
}: {
  insight: ReportInsight;
  onOpenDay: (date: string, amount: number) => void;
  onOpenItem: ReturnType<typeof useOpenExplorerItem>;
}) {
  switch (insight.kind) {
    case "large-purchase":
      return (
        <Link
          to="/dashboard/transactions/$id"
          params={{ id: insight.transactionId }}
          className={rowClassName}
        >
          <Row icon={Receipt} title={`Big purchase${insight.store ? ` at ${insight.store}` : ""}`}>
            {formatMoney(insight.amount)} on {dayjs(insight.date).format("D MMMM")}, well above
            what you usually pay in one go.
          </Row>
        </Link>
      );
    case "spending-spike":
      return (
        <button
          type="button"
          onClick={() => onOpenDay(insight.date, insight.amount)}
          className={rowClassName}
        >
          <Row icon={Flame} title={`Busy day: ${dayjs(insight.date).format("dddd D MMMM")}`}>
            {formatMoney(insight.amount)} in one day, against about{" "}
            {formatMoney(insight.typicalDailyAmount)} on an average day.
          </Row>
        </button>
      );
    case "new-product":
      return (
        <button
          type="button"
          onClick={() => onOpenItem("products", insight.key)}
          className={rowClassName}
        >
          <Row icon={Sparkles} title={`New: ${insight.name}`}>
            {formatMoney(insight.amount)} on something you hadn't bought before.
          </Row>
        </button>
      );
    case "new-recurring":
      return (
        <Link
          to="/dashboard/recurring/$id"
          params={{ id: insight.recurringId }}
          className={rowClassName}
        >
          <Row icon={Repeat} title={`New recurring: ${insight.name}`}>
            {formatMoney(insight.monthlyAmount)} a month adds up to{" "}
            {formatMoney(insight.yearlyAmount)} a year. Still worth it?
          </Row>
        </Link>
      );
    case "untagged-spending":
      return (
        <button
          type="button"
          onClick={() => onOpenItem("tags", UNTAGGED_KEY)}
          className={rowClassName}
        >
          <Row icon={Tag} title={`${Math.round(insight.share)}% of spending has no tag`}>
            {formatMoney(insight.amount)} isn't in any category. Tag it to make this report
            sharper.
          </Row>
        </button>
      );
  }
}

function Row({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
}) {
  return (
    <>
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{title}</span>
        <span className="block text-xs text-muted-foreground text-pretty">{children}</span>
      </span>
      <ChevronRight className="mt-1 size-3.5 shrink-0 text-muted-foreground/50 group-hover:text-muted-foreground" />
    </>
  );
}
