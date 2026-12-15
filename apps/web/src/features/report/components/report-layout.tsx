import type { ReactNode } from "react";

/** Wide only: a column becomes its own `report` container, so its cards lay out for the column's width. */
const wideColumn =
  "contents @min-[96rem]/report:flex @min-[96rem]/report:min-w-0 @min-[96rem]/report:flex-col @min-[96rem]/report:gap-4 @min-[96rem]/report:[container-type:inline-size] @min-[96rem]/report:[container-name:report]";

/** The insights rail is also a `rail` container, so cards can tell it apart from a phone of the same width. */
const railColumn = `${wideColumn} @min-[96rem]/report:[container-name:report_rail]`;

/**
 * Places the report's sections. Mobile: one column. Desktop: one column with
 * activity and records side by side. Wide: the data (headline, activity,
 * explorer) on the left, the insights (worth a look, what changed, records)
 * in a rail on the right.
 *
 * The columns are `display: contents` below wide, so their sections flow in
 * the outer grid and `order` interleaves them.
 */
export function ReportLayout({
  headline,
  insights,
  changes,
  activity,
  records,
  explorer,
}: Record<"headline" | "insights" | "changes" | "activity" | "records" | "explorer", ReactNode>) {
  return (
    // The grid queries the wrapper: a container's own styles can't query itself.
    <div className="@container/report">
    <div className="grid grid-cols-1 gap-4 @4xl/report:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] @min-[96rem]/report:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] @min-[96rem]/report:items-start">
      <div className={wideColumn}>
        <Slot className="order-1 col-span-full">{headline}</Slot>
        <Slot className="order-4 grid">{activity}</Slot>
        <Slot className="order-6 col-span-full">{explorer}</Slot>
      </div>
      <div className={railColumn}>
        <Slot className="order-2 col-span-full">{insights}</Slot>
        <Slot className="order-3 col-span-full">{changes}</Slot>
        <Slot className="order-5 grid">{records}</Slot>
      </div>
    </div>
    </div>
  );
}

/** A section's cell; empty sections (e.g. no insights) take no space. */
function Slot({ className, children }: { className: string; children: ReactNode }) {
  return <div className={`min-w-0 empty:hidden ${className}`}>{children}</div>;
}
