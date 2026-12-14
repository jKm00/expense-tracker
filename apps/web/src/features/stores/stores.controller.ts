import { singleFlight } from "@/lib/tanstack-query/single-flight";
import { createServerFn } from "@tanstack/react-start";
import { authenticated } from "../auth/auth.utils";
import { HOME_QUERY_KEY } from "@/features/home/home.queries";
import { MONTHLY_REPORT_QUERY_KEY } from "@/features/monthly-report/monthly-report.queries";
import { RECURRING_QUERY_KEY } from "@/features/recurring/recurring.queries";
import { SHORTCUT_QUERY_KEY } from "@/features/shortcuts/shortcuts.queries";
import { TRANSACTION_QUERY_KEY } from "@/features/transactions/transactions.queries";
import { YEAR_IN_REVIEW_QUERY_KEY } from "@/features/year-in-review/year-in-review.queries";
import { STORE_QUERY_KEY } from "./stores.queries";
import { storeService } from "./stores.service";
import { deleteStoreAliasSchema, mergeStoresSchema } from "./stores.dtos";

const getStores = createServerFn({ method: "GET" })
  .middleware([authenticated])
  .handler(async ({ context }) => {
    return await storeService.getStores(context.user.id);
  });

const mergeStores = createServerFn({ method: "POST" })
  .middleware([authenticated, singleFlight(() => [STORE_QUERY_KEY, TRANSACTION_QUERY_KEY, MONTHLY_REPORT_QUERY_KEY, YEAR_IN_REVIEW_QUERY_KEY, SHORTCUT_QUERY_KEY, RECURRING_QUERY_KEY, HOME_QUERY_KEY])])
  .validator(mergeStoresSchema)
  .handler(async ({ context, data }) => {
    return await storeService.mergeStores(context.user.id, data.sourceNames, data.targetName);
  });

const deleteStoreAlias = createServerFn({ method: "POST" })
  .middleware([authenticated, singleFlight(() => [STORE_QUERY_KEY])])
  .validator(deleteStoreAliasSchema)
  .handler(async ({ context, data }) => {
    return await storeService.deleteStoreAlias(context.user.id, data.aliasId);
  });

export const storeController = {
  getStores,
  mergeStores,
  deleteStoreAlias,
};
