import { Link } from "@tanstack/react-router";
import { ArrowRight, FileText, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  EmptyState,
  EmptyStateAction,
  EmptyStateMessage,
} from "@/components/custom/empty-state";
import { MonthlyReport as MonthlyReportData } from "../monthly-report.models";
import { formatMonth } from "../monthly-report.utils";
import { MonthlyReportSummary } from "./monthly-report-summary";
import {
  MonthlyReportCategories,
  MonthlyReportChanges,
} from "./monthly-report-breakdown";
import { MonthlyReportHighlights } from "./monthly-report-highlights";
import { MonthlyReportTrend } from "./monthly-report-trend";
import { ExploreLink } from "./explore-link";

export function MonthlyReport({ report }: { report: MonthlyReportData }) {
  const hasTrend = report.trend.some((point) => point.expenses > 0 || point.income > 0);

  if (report.transactionCount === 0) {
    return (
      <div className="@container/report space-y-4">
        <EmptyState icon={FileText}>
          <EmptyStateMessage>
            No transactions in {formatMonth(report.year, report.month)} yet. Add
            some and this report fills itself in.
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
        {hasTrend && <MonthlyReportTrend report={report} />}
      </div>
    );
  }

  return (
    <div className="@container/report space-y-4">
      <MonthlyReportSummary report={report} />
      <div className="grid items-start gap-4 @4xl/report:grid-cols-2">
        <MonthlyReportCategories report={report} />
        <MonthlyReportHighlights report={report} />
      </div>
      <MonthlyReportChanges report={report} />
      <MonthlyReportTrend report={report} />
      <Card size="sm">
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            Want every number behind this report? Explore has daily activity,
            all categories and products, and lets you drill into each one.
          </p>
          <Button asChild size="sm" variant="outline" className="shrink-0">
            <ExploreLink>
              Open Explore
              <ArrowRight className="size-4" />
            </ExploreLink>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
