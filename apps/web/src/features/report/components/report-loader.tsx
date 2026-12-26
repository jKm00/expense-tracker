import { useSuspenseQuery } from "@tanstack/react-query";
import dayjs from "dayjs";
import { UnexpectedError } from "@/components/custom/errors/unexpected-error";
import {
  ExpectedError,
  ExpectedErrorMessage,
  ExpectedErrorTitle,
} from "@/components/custom/errors/expected-error";
import { Route } from "@/routes/_app/dashboard/analytics";
import { reportQueries } from "../report.queries";
import { Report } from "./report";

export function ReportLoader() {
  const {
    period = "month",
    month = dayjs().month(),
    year = dayjs().year(),
  } = Route.useSearch();
  const {
    data: [expectedError, report],
    error: unexpectedError,
  } = useSuspenseQuery(reportQueries.getReportOptions({ period, year, month }));

  if (unexpectedError) {
    return <UnexpectedError />;
  }

  if (expectedError) {
    let title: string;
    let message: string;

    const reason = expectedError.reason;
    switch (reason) {
      case "REPORT_FUTURE_PERIOD":
        title = period === "month" ? "This month hasn't started yet" : "This year hasn't started yet";
        message = "There's nothing to report until it begins. Pick an earlier one.";
        break;
      case "REPORT_DB_ERROR":
      case "REPORT_RECURRING_ERROR":
      case "REPORT_DISMISSALS_ERROR":
        title = "Couldn't build your report";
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

  return <Report report={report} />;
}
