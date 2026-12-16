import type { QueryResolver } from "@/lib/tanstack-query/query-resolvers";
import { queryOptions } from "@tanstack/react-query";
import { transactionController } from "./transactions.controller";

export const TRANSACTION_QUERY_KEY = "transactions";

function getTransactionsOptions(year?: number, month?: number) {
  return queryOptions({
    queryKey: [TRANSACTION_QUERY_KEY, year, month],
    queryFn: () =>
      transactionController.getTransactions({
        data: {
          year,
          month,
        },
      }),
  });
}

function getTransactionKpisOptions(year?: number, month?: number) {
  return queryOptions({
    queryKey: [TRANSACTION_QUERY_KEY, "kpis", year, month],
    queryFn: () =>
      transactionController.getTransactionKpis({
        data: {
          year,
          month,
        },
      }),
  });
}

function getTransactionsNeedingReviewOptions() {
  return queryOptions({
    queryKey: [TRANSACTION_QUERY_KEY, "needs-review"],
    queryFn: () => transactionController.getTransactionsNeedingReview(),
  });
}

function getTransactionOptions(transactionId: string) {
  return queryOptions({
    queryKey: [TRANSACTION_QUERY_KEY, transactionId],
    queryFn: () =>
      transactionController.getTransaction({ data: { transactionId } }),
  });
}

function getByReceiptOptions(scanId: string) {
  return queryOptions({
    queryKey: [TRANSACTION_QUERY_KEY, "receipt", scanId],
    queryFn: () => transactionController.getByReceipt({ data: { scanId } }),
  });
}

export const transactionQueries = {
  getByReceiptOptions,
  getTransactionsOptions,
  getTransactionKpisOptions,
  getTransactionsNeedingReviewOptions,
  getTransactionOptions,
};

const optionalNumber = (value: unknown) =>
  typeof value === "number" ? value : undefined;

export const transactionQueryResolver: Record<string, QueryResolver> = {
  [TRANSACTION_QUERY_KEY]: ([, a, b, c]) => {
    if (a === "receipt") return typeof b === "string" ? getByReceiptOptions(b) : undefined;
    if (a === "kpis") {
      return getTransactionKpisOptions(optionalNumber(b), optionalNumber(c));
    }
    if (a === "needs-review") return getTransactionsNeedingReviewOptions();
    if (typeof a === "string") return getTransactionOptions(a);
    return getTransactionsOptions(optionalNumber(a), optionalNumber(b));
  },
};
