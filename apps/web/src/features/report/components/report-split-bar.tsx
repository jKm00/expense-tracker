import { cn } from "@/lib/utils";
import { formatMoney, formatShare } from "../report.utils";

/**
 * Categorical slots, fixed order, validated for colour-blind separation in
 * light and dark (dataviz palette). "Other" is neutral so it never reads as a series.
 */
const SLOT_CLASSES = [
  "bg-[#257de0] dark:bg-[#338ced]",
  "bg-[#f47230] dark:bg-[#e76624]",
  "bg-[#00b894] dark:bg-[#00a888]",
  "bg-[#f2a600] dark:bg-[#d28e05]",
  "bg-[#ee7fac] dark:bg-[#e24d8b]",
];
const OTHER_CLASS = "bg-muted-foreground/40";

/**
 * How a whole splits into parts: a thin segmented bar, with a list of names,
 * amounts and shares under it. Parts beyond the palette fold into "Other".
 */
export function ReportSplitBar({
  parts,
  total,
}: {
  /** Largest first. */
  parts: { name: string; amount: number }[];
  total: number;
}) {
  if (total <= 0 || parts.length === 0) return null;

  const shown = parts.slice(0, SLOT_CLASSES.length);
  const otherAmount = total - shown.reduce((sum, part) => sum + part.amount, 0);
  const rows = [
    ...shown.map((part, i) => ({ ...part, className: SLOT_CLASSES[i] })),
    // Rounding can leave a sliver; only show "Other" when it's real money.
    ...(otherAmount >= 0.5 ? [{ name: "Other", amount: otherAmount, className: OTHER_CLASS }] : []),
  ];

  return (
    <div className="space-y-3">
      {/* Decorative: the list below carries every name and figure. */}
      <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full" aria-hidden>
        {rows.map((row) => (
          <div
            key={row.name}
            className={cn("h-full min-w-1 first:rounded-l-full last:rounded-r-full", row.className)}
            style={{ flexGrow: row.amount, flexBasis: 0 }}
          />
        ))}
      </div>
      <ul className="space-y-1.5">
        {rows.map((row) => (
          <li key={row.name} className="flex items-center gap-2 text-sm">
            <span className={cn("size-2.5 shrink-0 rounded-full", row.className)} aria-hidden />
            <span className={cn("min-w-0 flex-1 truncate", row.name === "Other" && "text-muted-foreground")}>
              {row.name}
            </span>
            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
              {formatShare((row.amount / total) * 100)}
            </span>
            <span className="w-24 shrink-0 text-right font-mono text-sm tabular-nums">
              {formatMoney(row.amount)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
