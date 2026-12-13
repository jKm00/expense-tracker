import { Link } from "@tanstack/react-router";
import dayjs from "dayjs";
import {
  CalendarCheck,
  ChevronRight,
  Flame,
  type LucideIcon,
  Receipt,
  Sparkles,
  Tag,
} from "lucide-react";
import type { ReactNode } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { MonthlyReport, MonthlyReportHighlight } from "../monthly-report.models";
import { formatMoney, ordinal } from "../monthly-report.utils";
import { ExploreLink } from "./explore-link";

const staticRowClassName = "group flex items-start gap-3 rounded-lg px-2 py-2.5 -mx-2";
const rowClassName = `${staticRowClassName} transition-colors hover:bg-muted/60 outline-none focus-visible:ring-2 focus-visible:ring-ring`;

/** Things worth a second look: big one-offs, spikes, new buys, quiet stretches. */
export function MonthlyReportHighlights({ report }: { report: MonthlyReport }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Worth a look</CardTitle>
        <CardDescription>What stood out this month</CardDescription>
      </CardHeader>
      <CardContent className="space-y-0.5">
        {report.highlights.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nothing out of the ordinary. A calm, predictable month.
          </p>
        ) : (
          report.highlights.map((highlight) => (
            <HighlightRow
              key={getKey(highlight)}
              highlight={highlight}
              report={report}
            />
          ))
        )}
      </CardContent>
    </Card>
  );
}

function getKey(highlight: MonthlyReportHighlight) {
  switch (highlight.kind) {
    case "large-purchase":
      return `${highlight.kind}-${highlight.transactionId}`;
    case "new-product":
      return `${highlight.kind}-${highlight.productId}`;
    default:
      return highlight.kind;
  }
}

function HighlightRow({
  highlight,
  report,
}: {
  highlight: MonthlyReportHighlight;
  report: MonthlyReport;
}) {
  switch (highlight.kind) {
    case "large-purchase":
      return (
        <Link
          to="/dashboard/transactions/$id"
          params={{ id: highlight.transactionId }}
          className={rowClassName}
        >
          <Row icon={Receipt} title={`Big purchase${highlight.store ? ` at ${highlight.store}` : ""}`}>
            {formatMoney(highlight.amount)} on {dayjs(highlight.date).format("D MMMM")},
            well above what you usually pay in one go.
          </Row>
        </Link>
      );
    case "spending-spike":
      return (
        <ExploreLink
          focus={{ type: "day", day: highlight.day, series: "current" }}
          className={rowClassName}
        >
          <Row icon={Flame} title={`Busy day on the ${ordinal(highlight.day)}`}>
            {formatMoney(highlight.amount)} in one day, against about{" "}
            {formatMoney(highlight.typicalDailyAmount)} on an average day.
          </Row>
        </ExploreLink>
      );
    case "new-product":
      return (
        <ExploreLink
          focus={{ type: "product", id: highlight.productId }}
          className={rowClassName}
        >
          <Row icon={Sparkles} title={`New: ${highlight.name}`}>
            {formatMoney(highlight.amount)} on something you hadn't bought in
            the months before.
          </Row>
        </ExploreLink>
      );
    case "no-spend-streak":
      return (
        <div className={staticRowClassName}>
          <Row icon={CalendarCheck} title={`${highlight.days} days without spending`} hideChevron>
            {highlight.startDay === highlight.endDay
              ? `On the ${ordinal(highlight.startDay)}`
              : `From the ${ordinal(highlight.startDay)} to the ${ordinal(highlight.endDay)}`}
            {report.isCurrentMonth && highlight.endDay === report.daysElapsed
              ? ", and still going."
              : "."}
          </Row>
        </div>
      );
    case "untagged-spending":
      return (
        <ExploreLink focus={{ type: "tag", id: "untagged" }} className={rowClassName}>
          <Row icon={Tag} title={`${Math.round(highlight.share)}% of spending has no tag`}>
            {formatMoney(highlight.amount)} isn't in any category. Tag it to
            make this report sharper.
          </Row>
        </ExploreLink>
      );
  }
}

function Row({
  icon: Icon,
  title,
  hideChevron,
  children,
}: {
  icon: LucideIcon;
  title: string;
  hideChevron?: boolean;
  children: ReactNode;
}) {
  return (
    <>
      <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
        <Icon className="size-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{title}</p>
        <p className="text-xs text-muted-foreground text-pretty">{children}</p>
      </div>
      {!hideChevron && (
        <ChevronRight className="mt-1 size-3.5 shrink-0 text-muted-foreground/50 group-hover:text-muted-foreground" />
      )}
    </>
  );
}
