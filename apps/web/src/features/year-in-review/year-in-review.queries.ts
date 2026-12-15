import type { QueryResolver } from "@/lib/tanstack-query/query-resolvers";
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

export const yearInReviewQueryResolver: Record<string, QueryResolver> = {
  [YEAR_IN_REVIEW_QUERY_KEY]: ([, year, kind]) =>
    typeof year === "number" && kind === undefined ? getYearInReviewOptions(year) : undefined,
};
