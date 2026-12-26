import { singleFlight } from "@/lib/tanstack-query/single-flight";
import { PRODUCT_QUERY_KEY } from "@/features/products/products.queries";
import { TRANSACTION_QUERY_KEY } from "@/features/transactions/transactions.queries";
import { YEAR_IN_REVIEW_QUERY_KEY } from "@/features/year-in-review/year-in-review.queries";
import { getUserNow } from "@/lib/user-clock";
import { createServerFn } from "@tanstack/react-start";
import { authenticated } from "../auth/auth.utils";
import { transactionService } from "./transactions.service";
import {
  deleteTransactionSchema,
  getByReceiptSchema,
  getTransactionSchema,
  getTransactionsSchema,
  restoreTransactionSchema,
  saveTransactionSchema,
  updateTransactionSchema,
} from "./transactions.dtos";
import { REPORT_QUERY_KEY } from "@/features/report/report.queries";

const getByReceipt = createServerFn({ method: "GET" })
  .middleware([authenticated])
  .validator(getByReceiptSchema)
  .handler(({ context, data }) => transactionService.getByReceipt(context.user.id, data.scanId));

const getTransactions = createServerFn({ method: "GET" })
  .middleware([authenticated])
  .validator(getTransactionsSchema)
  .handler(async ({ context, data }) => {
    const userId = context.user.id;
    const { year, month } = data;
    return await transactionService.getTransactions(userId, year, month, getUserNow());
  });

const getTransaction = createServerFn({ method: "GET" })
  .middleware([authenticated])
  .validator(getTransactionSchema)
  .handler(async ({ context, data }) => {
    const userId = context.user.id;
    const transactionId = data.transactionId;
    return await transactionService.getTransaction(userId, transactionId);
  });

const getTransactionsNeedingReview = createServerFn({ method: "GET" })
  .middleware([authenticated])
  .handler(async ({ context }) => {
    return await transactionService.getTransactionsNeedingReview(
      context.user.id,
    );
  });

const getTransactionKpis = createServerFn({ method: "GET" })
  .middleware([authenticated])
  .validator(getTransactionsSchema)
  .handler(async ({ context, data }) => {
    const userId = context.user.id;
    return await transactionService.getTransactionKpis(userId, data, getUserNow());
  });

const saveTransaction = createServerFn({ method: "POST" })
  .middleware([authenticated, singleFlight(() => [TRANSACTION_QUERY_KEY, REPORT_QUERY_KEY, PRODUCT_QUERY_KEY, YEAR_IN_REVIEW_QUERY_KEY])])
  .validator(saveTransactionSchema)
  .handler(async ({ context, data }) => {
    const userId = context.user.id;
    return await transactionService.saveTransaction({
      transaction: {
        userId,
        store: data.store,
        description: data.description,
        date: data.date,
        source: data.source,
      },
      entries: data.entries,
    });
  });

const deleteTransaction = createServerFn({ method: "POST" })
  .middleware([authenticated, singleFlight(() => [TRANSACTION_QUERY_KEY, REPORT_QUERY_KEY, PRODUCT_QUERY_KEY, YEAR_IN_REVIEW_QUERY_KEY])])
  .validator(deleteTransactionSchema)
  .handler(async ({ context, data }) => {
    const userId = context.user.id;
    const { transactionId } = data;
    return await transactionService.deleteTransaction(userId, transactionId);
  });

const updateTransaction = createServerFn({ method: "POST" })
  .middleware([authenticated, singleFlight(() => [TRANSACTION_QUERY_KEY, REPORT_QUERY_KEY, PRODUCT_QUERY_KEY, YEAR_IN_REVIEW_QUERY_KEY])])
  .validator(updateTransactionSchema)
  .handler(async ({ context, data }) => {
    const userId = context.user.id;
    const { transactionId, ...updateData } = data;
    return await transactionService.updateTransaction(userId, transactionId, {
      transaction: {
        store: updateData.store,
        description: updateData.description,
        source: updateData.source,
        date: updateData.date,
      },
      entries: updateData.entries,
    });
  });

const restoreTransaction = createServerFn({ method: "POST" })
  .middleware([authenticated, singleFlight(() => [TRANSACTION_QUERY_KEY, REPORT_QUERY_KEY, PRODUCT_QUERY_KEY, YEAR_IN_REVIEW_QUERY_KEY])])
  .validator(restoreTransactionSchema)
  .handler(async ({ context, data }) => {
    const userId = context.user.id;
    const { transactionId, entries, ...transaction } = data;
    return await transactionService.updateTransaction(userId, transactionId, {
      transaction,
      entries,
    });
  });

export const transactionController = {
  restoreTransaction,
  getByReceipt,
  getTransactions,
  getTransactionsNeedingReview,
  getTransactionKpis,
  getTransaction,
  saveTransaction,
  deleteTransaction,
  updateTransaction,
};
