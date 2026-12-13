import { useMutation } from "@tanstack/react-query";
import {
  DeleteTransactionDTO,
  RestoreTransactionDTO,
  NewTransactionDTO,
  UpdateTransactionDTO,
} from "./transactions.dtos";
import { assertOnline } from "@/lib/offline-guard";
import { transactionController } from "./transactions.controller";
import { toast } from "sonner";

function saveTransaction() {
  return useMutation({
    mutationFn: async (data: NewTransactionDTO) => {
      assertOnline();
      return await transactionController.saveTransaction({ data });
    },
    onError: () => {
      toast.error(
        "Something unexpected happened when saving your transaction. Please try again!",
      );
    },
  });
}

function deleteTransaction() {
  return useMutation({
    mutationFn: async (data: DeleteTransactionDTO) => {
      assertOnline();
      return await transactionController.deleteTransaction({ data });
    },
    onError: () => {
      toast.error(
        "Something unexpected happened when trying to delete the transaction. Please try again!",
      );
    },
  });
}

function updateTransaction() {
  return useMutation({
    mutationFn: async (data: UpdateTransactionDTO) => {
      assertOnline();
      return await transactionController.updateTransaction({ data });
    },
    onError: () => {
      toast.error(
        "Something unexpected happened when updating your transaction. Please try again!",
      );
    },
  });
}

function restoreTransaction() {
  return useMutation({
    mutationFn: async (data: RestoreTransactionDTO) => {
      assertOnline();
      return await transactionController.restoreTransaction({ data });
    },
    onError: () => {
      toast.error("Could not undo. Please try again!");
    },
  });
}

export const transactionMutations = {
  restoreTransaction,
  saveTransaction,
  deleteTransaction,
  updateTransaction,
};
