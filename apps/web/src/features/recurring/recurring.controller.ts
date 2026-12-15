import { singleFlight } from "@/lib/tanstack-query/single-flight";
import { PRODUCT_QUERY_KEY } from "@/features/products/products.queries";
import { RECURRING_QUERY_KEY } from "@/features/recurring/recurring.queries";
import { REPORT_QUERY_KEY } from "@/features/report/report.queries";
import { createServerFn } from "@tanstack/react-start";
import { authenticated } from "../auth/auth.utils";
import { recurringService } from "./recurring.service";
import {
  createRecurringSchema,
  deleteRecurringSchema,
  getRecurringSchema,
  processRecurringJobSchema,
  updateRecurringSchema,
} from "./recurring.dtos";

const getRecurrings = createServerFn({ method: "GET" })
  .middleware([authenticated])
  .handler(async ({ context }) => {
    const userId = context.user.id;
    return await recurringService.getRecurrings(userId);
  });

const getRecurring = createServerFn({ method: "GET" })
  .middleware([authenticated])
  .validator(getRecurringSchema)
  .handler(async ({ context, data }) => {
    const userId = context.user.id;
    const { recurringId } = data;
    return await recurringService.getRecurring(userId, recurringId);
  });

const createRecurring = createServerFn({ method: "POST" })
  .middleware([authenticated, singleFlight(() => [RECURRING_QUERY_KEY, PRODUCT_QUERY_KEY, REPORT_QUERY_KEY])])
  .validator(createRecurringSchema)
  .handler(async ({ context, data }) => {
    const userId = context.user.id;
    return await recurringService.createRecurring(userId, {
      product: data.product,
      store: data.store,
      price: data.price,
      interval: data.interval,
      type: data.type,
      start: data.start,
      end: data.end,
      isActive: data.isActive,
    });
  });

const updateRecurring = createServerFn({ method: "POST" })
  .middleware([authenticated, singleFlight(() => [RECURRING_QUERY_KEY, PRODUCT_QUERY_KEY, REPORT_QUERY_KEY])])
  .validator(updateRecurringSchema)
  .handler(async ({ context, data }) => {
    const userId = context.user.id;
    const { recurringId, ...updateData } = data;
    return await recurringService.updateRecurring(userId, recurringId, updateData);
  });

const deleteRecurring = createServerFn({ method: "POST" })
  .middleware([authenticated, singleFlight(() => [RECURRING_QUERY_KEY, REPORT_QUERY_KEY])])
  .validator(deleteRecurringSchema)
  .handler(async ({ context, data }) => {
    const userId = context.user.id;
    const { recurringId } = data;
    return await recurringService.deleteRecurring(userId, recurringId);
  });

const processRecurringJob = createServerFn({ method: "POST" })
  .validator(processRecurringJobSchema)
  .handler(async ({ data }) => {
    return await recurringService.processRecurringJob(data.jobToken);
  });

export const recurringController = {
  getRecurrings,
  getRecurring,
  createRecurring,
  updateRecurring,
  deleteRecurring,
  processRecurringJob,
};
