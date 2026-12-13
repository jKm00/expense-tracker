import { assertOnline } from "@/lib/offline-guard";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  CompleteReceiptCheckoutScanDTO,
  CompleteReceiptTransactionReplacementScanDTO,
  CompleteReceiptTransactionScanDTO,
  CreateScanUploadDTO,
} from "./receipt-scanning.dtos";
import { receiptScanningController } from "./receipt-scanning.controller";
import { RECEIPT_SCANNING_QUERY_KEY } from "./receipt-scanning.queries";

function createScanUpload() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreateScanUploadDTO) => {
      assertOnline();
      return await receiptScanningController.createScanUpload({ data });
    },
    onError: () => {
      toast.error("Something unexpected happened while starting the scan. Please try again!");
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: [RECEIPT_SCANNING_QUERY_KEY, "list"] });
    },
  });
}

function deleteScan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (scanId: string) => {
      assertOnline();
      return await receiptScanningController.deleteScan({ data: { scanId } });
    },
    onSettled: () => qc.invalidateQueries({ queryKey: [RECEIPT_SCANNING_QUERY_KEY] }),
  });
}

function completeTransactionScan() {
  return useMutation({
    mutationFn: async (data: CompleteReceiptTransactionScanDTO) => {
      assertOnline();
      return await receiptScanningController.completeTransactionScan({ data });
    },
    onSuccess: (result) => {
      const [error] = result;
      if (error) {
        toast.error(error.message ?? "Failed to save scanned transaction. Please try again!");
        return;
      }
    },
    onError: () => {
      toast.error("Something unexpected happened when saving the scanned transaction. Please try again!");
    },
  });
}

function completeCheckoutScan() {
  return useMutation({
    mutationFn: async (data: CompleteReceiptCheckoutScanDTO) => {
      assertOnline();
      return await receiptScanningController.completeCheckoutScan({ data });
    },
    onSuccess: (result) => {
      const [error] = result;
      if (error) {
        toast.error(error.message ?? "Failed to complete scanned checkout. Please try again!");
        return;
      }
    },
    onError: () => {
      toast.error("Something unexpected happened when completing the scanned checkout. Please try again!");
    },
  });
}

function completeTransactionReplacementScan() {
  return useMutation({
    mutationFn: async (data: CompleteReceiptTransactionReplacementScanDTO) => {
      assertOnline();
      return await receiptScanningController.completeTransactionReplacementScan({ data });
    },
    onSuccess: (result) => {
      const [error] = result;
      if (error) {
        toast.error(error.message ?? "Failed to replace transaction with scanned receipt. Please try again!");
        return;
      }
    },
    onError: () => {
      toast.error("Something unexpected happened when replacing the transaction. Please try again!");
    },
  });
}

export const receiptScanningMutations = {
  createScanUpload,
  deleteScan,
  completeTransactionScan,
  completeCheckoutScan,
  completeTransactionReplacementScan,
};
