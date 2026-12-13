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

function getYearDetailsOptions(year: number) {
  return queryOptions({
    queryKey: [YEAR_IN_REVIEW_QUERY_KEY, year, "details"],
    queryFn: () => yearInReviewController.getYearDetails({ data: { year } }),
  });
}

export const yearInReviewQueries = {
  getYearInReviewOptions,
  getYearDetailsOptions,
};

export const yearInReviewQueryResolver: Record<string, QueryResolver> = {
  [YEAR_IN_REVIEW_QUERY_KEY]: ([, year, kind]) => {
    if (typeof year !== "number") return undefined;
    if (kind === "details") return getYearDetailsOptions(year);
    return kind === undefined ? getYearInReviewOptions(year) : undefined;
  },
};
