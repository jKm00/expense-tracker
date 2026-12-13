import { Link } from "@tanstack/react-router";
import { FileText, LayoutGrid } from "lucide-react";
import { cn } from "@/lib/utils";

export type AnalyticsView = "report" | "explore";

const tabs = [
  { view: "report", label: "Report", icon: FileText },
  { view: "explore", label: "Explore", icon: LayoutGrid },
] as const;

/** Switches between the monthly report (default) and the explore dashboard. */
export function AnalyticsTabs({ view }: { view: AnalyticsView }) {
  return (
    <nav
      aria-label="Analytics views"
      className="inline-flex h-9 items-center gap-1 rounded-lg bg-muted p-1"
    >
      {tabs.map((tab) => {
        const isActive = tab.view === view;
        return (
          <Link
            key={tab.view}
            to="/dashboard/analytics"
            // The report is the default view, so it keeps the URL clean.
            search={(prev) => ({
              ...prev,
              view: tab.view === "report" ? undefined : tab.view,
              focus: undefined,
              from: undefined,
            })}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "inline-flex h-7 items-center gap-1.5 rounded-md px-3 text-xs font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
              isActive && "bg-background text-foreground shadow-sm",
            )}
          >
            <tab.icon className="size-3.5" />
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
