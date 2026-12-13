import { useSuspenseQuery } from "@tanstack/react-query";
import { UnexpectedError } from "@/components/custom/errors/unexpected-error";
import {
  ExpectedError,
  ExpectedErrorMessage,
  ExpectedErrorTitle,
} from "@/components/custom/errors/expected-error";
import { yearInReviewQueries } from "../year-in-review.queries";
import { YearInReviewStory } from "./year-in-review-story";

export function YearInReviewLoader({ year }: { year: number }) {
  const {
    data: [expectedError, review],
    error: unexpectedError,
  } = useSuspenseQuery(yearInReviewQueries.getYearInReviewOptions(year));

  if (unexpectedError) {
    return <UnexpectedError />;
  }

  if (expectedError) {
    let title: string;
    let message: string;

    const reason = expectedError.reason;
    switch (reason) {
      case "YEAR_IN_REVIEW_DB_ERROR":
        title = "Database error";
        message =
          "Something went wrong while putting together your year. Please try again!";
        break;
      case "YEAR_IN_REVIEW_UNAVAILABLE":
        title = "Not quite yet";
        message =
          "Year in Review opens up every December. Check back then!";
        break;
      default:
        title = "Unexpected error";
        message = `Something unexpected happened: ${reason satisfies never}. Please try again!`;
        break;
    }
    return (
      <ExpectedError>
        <ExpectedErrorTitle>{title}</ExpectedErrorTitle>
        <ExpectedErrorMessage>{message}</ExpectedErrorMessage>
      </ExpectedError>
    );
  }

  return <YearInReviewStory review={review} />;
}
