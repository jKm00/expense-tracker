import { useSuspenseQuery } from "@tanstack/react-query";
import dayjs from "dayjs";
import { UnexpectedError } from "@/components/custom/errors/unexpected-error";
import {
  ExpectedError,
  ExpectedErrorMessage,
  ExpectedErrorTitle,
} from "@/components/custom/errors/expected-error";
import { Route } from "@/routes/_app/dashboard/analytics";
import { monthlyReportQueries } from "../monthly-report.queries";
import { MonthlyReport } from "./monthly-report";

export function MonthlyReportLoader() {
  const { month = dayjs().month(), year = dayjs().year() } = Route.useSearch();
  const {
    data: [expectedError, report],
    error: unexpectedError,
  } = useSuspenseQuery(monthlyReportQueries.getMonthlyReportOptions(year, month));

  if (unexpectedError) {
    return <UnexpectedError />;
  }

  if (expectedError) {
    let title: string;
    let message: string;

    const reason = expectedError.reason;
    switch (reason) {
      case "MONTHLY_REPORT_FUTURE_MONTH":
        title = "This month hasn't started yet";
        message =
          "There's nothing to report until the month begins. Pick an earlier month to see its report.";
        break;
      case "MONTHLY_REPORT_DB_ERROR":
      case "MONTHLY_REPORT_PREFERENCES_ERROR":
        title = "Couldn't build your report";
        message =
          "Something went wrong while loading your transactions. Please try again!";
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

  return <MonthlyReport report={report} />;
}
