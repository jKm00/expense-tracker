import { singleFlight } from "@/lib/tanstack-query/single-flight";
import { ANALYTICS_PREFERENCES_QUERY_KEY } from "@/features/analytics/analytics.queries";
import { createServerFn } from "@tanstack/react-start";
import { authenticated } from "@/features/auth/auth.utils";
import { analyticsService } from "./analytics.service";
import { updateAnalyticsExclusionsSchema } from "./analytics.dtos";
import { MONTHLY_REPORT_QUERY_KEY } from "@/features/monthly-report/monthly-report.queries";

const getPreferences = createServerFn({ method: "GET" })
  .middleware([authenticated])
  .handler(async ({ context }) => {
    return await analyticsService.getPreferences(context.user.id);
  });

const updateExclusions = createServerFn({ method: "POST" })
  .middleware([authenticated, singleFlight(() => [ANALYTICS_PREFERENCES_QUERY_KEY, MONTHLY_REPORT_QUERY_KEY])])
  .validator(updateAnalyticsExclusionsSchema)
  .handler(async ({ context, data }) => {
    return await analyticsService.updateExclusions(
      context.user.id,
      data.type,
      data.ids,
    );
  });

export const analyticsController = {
  getPreferences,
  updateExclusions,
};
