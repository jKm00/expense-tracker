import { assertOnline } from "@/lib/offline-guard";
import { useMutation } from "@tanstack/react-query";
import {
  CreateRecurringDTO,
  DeleteRecurringDTO,
  UpdateRecurringDTO,
} from "./recurring.dtos";
import { recurringController } from "./recurring.controller";
import { toast } from "sonner";

function createRecurring() {
  return useMutation({
    mutationFn: async (data: CreateRecurringDTO) => {
      assertOnline();
      return await recurringController.createRecurring({ data });
    },
    onError: () => {
      toast.error("Failed to create recurring transaction. Please try again!");
    },
  });
}

function updateRecurring() {
  return useMutation({
    mutationFn: async (data: UpdateRecurringDTO) => {
      assertOnline();
      return await recurringController.updateRecurring({ data });
    },
    onError: () => {
      toast.error("Failed to update recurring transaction. Please try again!");
    },
  });
}

function deleteRecurring() {
  return useMutation({
    mutationFn: async (data: DeleteRecurringDTO) => {
      assertOnline();
      return await recurringController.deleteRecurring({ data });
    },
    onError: () => {
      toast.error("Failed to delete recurring transaction. Please try again!");
    },
  });
}

export const recurringMutations = {
  createRecurring,
  updateRecurring,
  deleteRecurring,
};
