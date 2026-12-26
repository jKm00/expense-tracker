import { createServerFn } from "@tanstack/react-start";
import { getUserNow } from "@/lib/user-clock";
import { authenticated } from "../auth/auth.utils";
import { yearInReviewService } from "./year-in-review.service";
import { getYearInReviewSchema } from "./year-in-review.dtos";

const getYearInReview = createServerFn({ method: "GET" })
  .middleware([authenticated])
  .validator(getYearInReviewSchema)
  .handler(async ({ context, data }) => {
    return await yearInReviewService.getYearInReview(
      context.user.id,
      data.year,
      getUserNow(),
    );
  });

export const yearInReviewController = {
  getYearInReview,
};
