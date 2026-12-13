import { useSuspenseQuery } from "@tanstack/react-query";
import { UnexpectedError } from "@/components/custom/errors/unexpected-error";
import {
  ExpectedError,
  ExpectedErrorMessage,
  ExpectedErrorTitle,
} from "@/components/custom/errors/expected-error";
import { yearInReviewQueries } from "../year-in-review.queries";
import { YearOverview } from "./year-overview";

export function YearOverviewLoader({ year }: { year: number }) {
  const {
    data: [expectedError, details],
    error: unexpectedError,
  } = useSuspenseQuery(yearInReviewQueries.getYearDetailsOptions(year));

  if (unexpectedError) {
    return <UnexpectedError />;
  }

  if (expectedError) {
    let title: string;
    let message: string;

    const reason = expectedError.reason;
    switch (reason) {
      case "YEAR_DETAILS_FUTURE_YEAR":
        title = "This year hasn't started yet";
        message = "There's nothing to show until the year begins. Pick an earlier year.";
        break;
      case "YEAR_DETAILS_DB_ERROR":
        title = "Couldn't load your year";
        message = "Something went wrong while loading your transactions. Please try again!";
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

  return <YearOverview details={details} />;
}
