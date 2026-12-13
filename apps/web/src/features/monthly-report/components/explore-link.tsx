import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import {
  type AnalyticsFocus,
  serializeAnalyticsFocus,
} from "@/features/analytics/analytics.utils";

/** Opens the Explore tab for the same month, drilled into `focus` if given. */
export function ExploreLink({
  focus,
  className,
  children,
}: {
  focus?: AnalyticsFocus;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link
      to="/dashboard/analytics"
      search={(prev) => ({
        ...prev,
        view: "explore",
        focus: focus ? serializeAnalyticsFocus(focus) : undefined,
        from: focus ? "report" : undefined,
      })}
      className={className}
    >
      {children}
    </Link>
  );
}
