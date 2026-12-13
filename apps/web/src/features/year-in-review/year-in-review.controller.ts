import { createServerFn } from "@tanstack/react-start";
import { authenticated } from "../auth/auth.utils";
import { yearInReviewService } from "./year-in-review.service";
import { getYearInReviewSchema, getYearItemPurchasesSchema } from "./year-in-review.dtos";

const getYearInReview = createServerFn({ method: "GET" })
  .middleware([authenticated])
  .validator(getYearInReviewSchema)
  .handler(async ({ context, data }) => {
    return await yearInReviewService.getYearInReview(context.user.id, data.year);
  });

const getYearDetails = createServerFn({ method: "GET" })
  .middleware([authenticated])
  .validator(getYearInReviewSchema)
  .handler(async ({ context, data }) => {
    return await yearInReviewService.getYearDetails(context.user.id, data.year);
  });

const getYearItemPurchases = createServerFn({ method: "GET" })
  .middleware([authenticated])
  .validator(getYearItemPurchasesSchema)
  .handler(async ({ context, data }) => {
    return await yearInReviewService.getYearItemPurchases(context.user.id, data);
  });

export const yearInReviewController = {
  getYearInReview,
  getYearDetails,
  getYearItemPurchases,
};
