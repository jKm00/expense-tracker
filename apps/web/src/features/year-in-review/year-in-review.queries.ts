import { queryOptions } from "@tanstack/react-query";
import { yearInReviewController } from "./year-in-review.controller";

export const YEAR_IN_REVIEW_QUERY_KEY = "year-in-review";

function getYearInReviewOptions(year: number) {
  return queryOptions({
    queryKey: [YEAR_IN_REVIEW_QUERY_KEY, year],
    queryFn: () => yearInReviewController.getYearInReview({ data: { year } }),
  });
}

export const yearInReviewQueries = {
  getYearInReviewOptions,
};
