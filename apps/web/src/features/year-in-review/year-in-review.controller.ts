import { createServerFn } from "@tanstack/react-start";
import { authenticated } from "../auth/auth.utils";
import { yearInReviewService } from "./year-in-review.service";
import { getYearInReviewSchema } from "./year-in-review.dtos";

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

export const yearInReviewController = {
  getYearInReview,
  getYearDetails,
};
