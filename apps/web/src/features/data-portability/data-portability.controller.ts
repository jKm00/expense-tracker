import { createServerFn } from "@tanstack/react-start";
import { authenticated } from "@/features/auth/auth.utils";
import { singleFlight } from "@/lib/tanstack-query/single-flight";
import { ANALYTICS_PREFERENCES_QUERY_KEY } from "@/features/analytics/analytics.queries";
import { PRODUCT_QUERY_KEY } from "@/features/products/products.queries";
import { RECURRING_QUERY_KEY } from "@/features/recurring/recurring.queries";
import { TAG_QUERY_KEY } from "@/features/tags/tags.queries";
import { TRANSACTION_QUERY_KEY } from "@/features/transactions/transactions.queries";
import { YEAR_IN_REVIEW_QUERY_KEY } from "@/features/year-in-review/year-in-review.queries";
import { dataPortabilityService } from "./data-portability.service";
import { applyImportSchema, exportPeriodSchema, previewImportSchema } from "./data-portability.dtos";
import { MONTHLY_REPORT_QUERY_KEY } from "@/features/monthly-report/monthly-report.queries";

const exportData = createServerFn({ method: "POST" })
  .middleware([authenticated])
  .validator(exportPeriodSchema)
  .handler(async ({ context, data }) => {
    return await dataPortabilityService.exportData(context.user.id, data);
  });

const previewImport = createServerFn({ method: "POST" })
  .middleware([authenticated])
  .validator(previewImportSchema)
  .handler(async ({ context, data }) => {
    return await dataPortabilityService.previewImport(context.user.id, data.payload);
  });

const applyImport = createServerFn({ method: "POST" })
  .middleware([
    authenticated,
    singleFlight(() => [
      TRANSACTION_QUERY_KEY,
      MONTHLY_REPORT_QUERY_KEY,
      PRODUCT_QUERY_KEY,
      TAG_QUERY_KEY,
      RECURRING_QUERY_KEY,
      ANALYTICS_PREFERENCES_QUERY_KEY,
      YEAR_IN_REVIEW_QUERY_KEY,
    ]),
  ])
  .validator(applyImportSchema)
  .handler(async ({ context, data }) => {
    return await dataPortabilityService.applyImport(context.user.id, data.payload);
  });

export const dataPortabilityController = {
  exportData,
  previewImport,
  applyImport,
};
