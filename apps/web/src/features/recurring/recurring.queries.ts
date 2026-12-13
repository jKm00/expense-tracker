import type { QueryResolver } from "@/lib/tanstack-query/query-resolvers";
import { queryOptions } from "@tanstack/react-query";
import { recurringController } from "./recurring.controller";

export const RECURRING_QUERY_KEY = "recurring";

function getRecurringsOptions() {
  return queryOptions({
    queryKey: [RECURRING_QUERY_KEY],
    queryFn: recurringController.getRecurrings,
  });
}

function getRecurringOptions(recurringId: string) {
  return queryOptions({
    queryKey: [RECURRING_QUERY_KEY, recurringId],
    queryFn: () =>
      recurringController.getRecurring({ data: { recurringId } }),
  });
}

export const recurringQueries = {
  getRecurringsOptions,
  getRecurringOptions,
};

export const recurringQueryResolver: Record<string, QueryResolver> = {
  [RECURRING_QUERY_KEY]: ([, id]) => {
    if (id === undefined) return getRecurringsOptions();
    return typeof id === "string" ? getRecurringOptions(id) : undefined;
  },
};
