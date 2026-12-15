import { Link } from "@tanstack/react-router";
import { FileText, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  EmptyState,
  EmptyStateAction,
  EmptyStateMessage,
} from "@/components/custom/empty-state";
import type { Report as ReportData } from "../report.models";
import { formatMonth } from "../report.utils";
import { ReportHeadline } from "./report-headline";
import { ReportInsights } from "./report-insights";
import { ReportChanges } from "./report-changes";
import { ReportActivity } from "./report-activity";
import { ReportRecords } from "./report-records";
import { ReportExplorer } from "./report-explorer";
import { ReportLayout } from "./report-layout";

/**
 * Insight first, data underneath: the headline and what's worth acting on,
 * then what changed, then the charts and lists to dig into. See
 * `ReportLayout` for how they're placed per screen size.
 */
export function Report({ report }: { report: ReportData }) {
  if (report.transactionCount === 0) {
    const label =
      report.month === null ? String(report.year) : formatMonth(report.year, report.month);
    return (
      <EmptyState icon={FileText}>
        <EmptyStateMessage>
          No transactions in {label} yet. Add some and this report fills itself in.
        </EmptyStateMessage>
        <EmptyStateAction>
          <Button asChild size="sm" variant="outline">
            <Link to="/dashboard/transactions/new">
              <Plus className="size-4" />
              Create transaction
            </Link>
          </Button>
        </EmptyStateAction>
      </EmptyState>
    );
  }

  return (
    <ReportLayout
      headline={<ReportHeadline report={report} />}
      insights={<ReportInsights report={report} />}
      changes={<ReportChanges report={report} />}
      activity={<ReportActivity report={report} />}
      records={<ReportRecords report={report} />}
      explorer={<ReportExplorer report={report} />}
    />
  );
}
