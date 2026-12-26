import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { assertOnline } from "@/lib/offline-guard";
import { optimisticallyUpdate } from "@/lib/tanstack-query/optimistic";
import { reportController } from "./report.controller";
import type { GetReportDTO, RestoreInsightDTO } from "./report.dtos";
import type { ReportDismissal } from "./report.models";
import { reportQueries } from "./report.queries";

// Dismiss and undo run in click order, so a quick undo reaches the server last.
const DISMISSAL_MUTATION_SCOPE = { id: "report-dismissals" };

/** Hides the insight right away, in the report it was dismissed from. */
function dismissInsight(report: GetReportDTO) {
  const qc = useQueryClient();

  return useMutation({
    scope: DISMISSAL_MUTATION_SCOPE,
    mutationFn: async (data: ReportDismissal) => {
      assertOnline();
      return await reportController.dismissInsight({ data });
    },
    onMutate: async (dismissal) => ({
      rollback: await optimisticallyUpdate(
        qc,
        reportQueries.getReportOptions(report).queryKey,
        (data) => ({
          ...data,
          insights: data.insights.filter(
            (insight) =>
              insight.dismissal.kind !== dismissal.kind ||
              insight.dismissal.subject !== dismissal.subject,
          ),
          dismissals: [dismissal, ...data.dismissals],
        }),
      ),
    }),
    onSuccess: ([error], _dismissal, context) => {
      if (error) {
        context?.rollback();
        toast.error("Couldn't dismiss this item. Please try again!");
      }
    },
    onError: (_error, _dismissal, context) => {
      context?.rollback();
      toast.error("Something unexpected happened dismissing this item. Please try again!");
    },
  });
}

function restoreInsight() {
  return useMutation({
    scope: DISMISSAL_MUTATION_SCOPE,
    mutationFn: async ({ kind, subject }: RestoreInsightDTO) => {
      assertOnline();
      return await reportController.restoreInsight({ data: { kind, subject } });
    },
    onSuccess: ([error]) => {
      if (error) {
        toast.error("Couldn't restore this item. Please try again!");
      }
    },
    onError: () => {
      toast.error("Something unexpected happened restoring this item. Please try again!");
    },
  });
}

export const reportMutations = {
  dismissInsight,
  restoreInsight,
};
