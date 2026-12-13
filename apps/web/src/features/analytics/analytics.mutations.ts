import { assertOnline } from "@/lib/offline-guard";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { analyticsController } from "./analytics.controller";
import { UpdateAnalyticsExclusionsDTO } from "./analytics.dtos";

function updateExclusions() {
  return useMutation({
    mutationFn: async (data: UpdateAnalyticsExclusionsDTO) => {
      assertOnline();
      return await analyticsController.updateExclusions({ data });
    },
    onError: () => {
      toast.error(
        "Something unexpected happened when saving chart configuration. Please try again!",
      );
    },
  });
}

export const analyticsMutations = {
  updateExclusions,
};
