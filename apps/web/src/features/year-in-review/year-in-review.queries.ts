import type { QueryResolver } from "@/lib/tanstack-query/query-resolvers";
import { queryOptions } from "@tanstack/react-query";
import { yearInReviewController } from "./year-in-review.controller";
import type { YearDetailsKind } from "./year-in-review.models";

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

function getYearItemPurchasesOptions(
  year: number,
  kind: YearDetailsKind,
  itemKey: string,
  month: number,
) {
  return queryOptions({
    queryKey: [YEAR_IN_REVIEW_QUERY_KEY, year, "purchases", kind, itemKey, month],
    queryFn: () =>
      yearInReviewController.getYearItemPurchases({ data: { year, kind, itemKey, month } }),
  });
}

export const yearInReviewQueries = {
  getYearInReviewOptions,
  getYearDetailsOptions,
  getYearItemPurchasesOptions,
};

const KINDS: YearDetailsKind[] = ["products", "tags", "stores"];

export const yearInReviewQueryResolver: Record<string, QueryResolver> = {
  [YEAR_IN_REVIEW_QUERY_KEY]: ([, year, kind, itemKind, itemKey, month]) => {
    if (typeof year !== "number") return undefined;
    if (kind === "details") return getYearDetailsOptions(year);
    if (kind === "purchases") {
      const isValid =
        KINDS.includes(itemKind as YearDetailsKind) &&
        typeof itemKey === "string" &&
        typeof month === "number";
      return isValid
        ? getYearItemPurchasesOptions(year, itemKind as YearDetailsKind, itemKey as string, month as number)
        : undefined;
    }
    return kind === undefined ? getYearInReviewOptions(year) : undefined;
  },
};
