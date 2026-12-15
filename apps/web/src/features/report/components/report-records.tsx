import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import dayjs from "dayjs";
import { CalendarCheck, CalendarDays, Crown, type LucideIcon, Receipt, Repeat2, Store } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Report } from "../report.models";
import { formatMoney } from "../report.utils";

type Record = {
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  detail?: string;
  to?: { transactionId: string };
};

/**
 * Fun facts about the period. A list beside the chart on desktop, a row of
 * swipeable chips on mobile, so they don't push the explorer down.
 */
export function ReportRecords({ report }: { report: Report }) {
  const records = getRecords(report);
  if (records.length === 0) return null;

  return (
    <Card size="sm" className="min-w-0 max-md:gap-2 max-md:border-0 max-md:bg-transparent max-md:py-0 max-md:shadow-none max-md:ring-0">
      <CardHeader className="max-md:px-0">
        <CardTitle>Records</CardTitle>
      </CardHeader>
      <CardContent className="max-md:px-0">
        <ul className="-mx-4 flex snap-x snap-mandatory gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:block md:space-y-0 md:divide-y md:overflow-visible md:px-0 md:pb-0">
          {records.map((record) => (
            <li
              key={record.label}
              className="w-40 shrink-0 snap-start rounded-xl border bg-card p-3 md:w-auto md:rounded-none md:border-0 md:bg-transparent md:px-0 md:py-2.5 md:first:pt-0 md:last:pb-0"
            >
              {record.to ? (
                <Link
                  to="/dashboard/transactions/$id"
                  params={{ id: record.to.transactionId }}
                  className="block rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <RecordContent record={record} />
                </Link>
              ) : (
                <RecordContent record={record} />
              )}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

function RecordContent({ record }: { record: Record }) {
  const Icon = record.icon;
  return (
    <div className="flex flex-col gap-1.5 md:flex-row md:items-start md:gap-3">
      {/* As tall as one line of text, so the icon centres on the label. */}
      <span className="flex shrink-0 items-center md:h-5">
        <Icon className="size-4 text-muted-foreground" />
      </span>
      <div className="min-w-0 flex-1 md:flex md:items-start md:justify-between md:gap-3">
        <p className="truncate text-xs text-muted-foreground md:text-sm">{record.label}</p>
        <div className="min-w-0 md:text-right">
          <p className="truncate text-sm font-medium">{record.value}</p>
          {record.detail && (
            <p className="truncate text-xs text-muted-foreground">{record.detail}</p>
          )}
        </div>
      </div>
    </div>
  );
}

function getRecords(report: Report): Record[] {
  const { records } = report;
  const isYear = report.month === null;
  const rows: Record[] = [];

  if (records.biggestPurchase) {
    rows.push({
      icon: Receipt,
      label: "Biggest purchase",
      value: formatMoney(records.biggestPurchase.amount),
      detail: `${records.biggestPurchase.store}, ${dayjs(records.biggestPurchase.date).format("D MMM")}`,
      to: { transactionId: records.biggestPurchase.transactionId },
    });
  }
  if (records.biggestDay) {
    rows.push({
      icon: CalendarDays,
      label: "Most expensive day",
      value: dayjs(records.biggestDay.date).format(isYear ? "ddd D MMM" : "dddd D"),
      detail: formatMoney(records.biggestDay.amount),
    });
  }
  if (records.mostBought) {
    rows.push({
      icon: Repeat2,
      label: "Most bought",
      value: records.mostBought.name,
      detail: `${formatQuantity(records.mostBought.count)}× · ${formatMoney(records.mostBought.amount)}`,
    });
  }
  if (records.goToStore) {
    rows.push({
      icon: Store,
      label: "Go-to store",
      value: records.goToStore.name,
      detail: `${records.goToStore.count} ${records.goToStore.count === 1 ? "visit" : "visits"} · ${formatMoney(records.goToStore.amount)}`,
    });
  }
  if (records.busiestWeekday) {
    rows.push({
      icon: Crown,
      label: "Busiest weekday",
      value: `${dayjs().day(records.busiestWeekday.weekday).format("dddd")}s`,
      detail: `${records.busiestWeekday.count} purchases`,
    });
  }
  if (records.longestNoSpendStreak > 1) {
    rows.push({
      icon: CalendarCheck,
      label: "No-spend streak",
      value: `${records.longestNoSpendStreak} days`,
    });
  }

  return rows;
}

function formatQuantity(count: number) {
  return Number.isInteger(count) ? String(count) : count.toFixed(1);
}
