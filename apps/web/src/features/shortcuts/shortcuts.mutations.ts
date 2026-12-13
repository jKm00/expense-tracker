import { assertOnline } from "@/lib/offline-guard";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { shortcutController } from "./shortcuts.controller";
import {
  ApplyShortcutDTO,
  CreateShortcutDTO,
  DeleteShortcutDTO,
  ReorderShortcutsDTO,
  UpdateShortcutDTO,
} from "./shortcuts.dtos";

function createShortcut() {
  return useMutation({
    mutationFn: async (data: CreateShortcutDTO) => {
      assertOnline();
      return await shortcutController.createShortcut({ data });
    },
    onError: () => {
      toast.error("Failed to create shortcut. Please try again!");
    },
  });
}

function updateShortcut() {
  return useMutation({
    mutationFn: async (data: UpdateShortcutDTO) => {
      assertOnline();
      return await shortcutController.updateShortcut({ data });
    },
    onError: () => {
      toast.error("Failed to update shortcut. Please try again!");
    },
  });
}

function deleteShortcut() {
  return useMutation({
    mutationFn: async (data: DeleteShortcutDTO) => {
      assertOnline();
      return await shortcutController.deleteShortcut({ data });
    },
    onError: () => {
      toast.error("Failed to delete shortcut. Please try again!");
    },
  });
}

function reorderShortcuts() {
  return useMutation({
    mutationFn: async (data: ReorderShortcutsDTO) => {
      assertOnline();
      return await shortcutController.reorderShortcuts({ data });
    },
    onError: () => {
      toast.error("Failed to reorder shortcuts. Please try again!");
    },
  });
}

function applyShortcut() {
  return useMutation({
    mutationFn: async (data: ApplyShortcutDTO) => {
      assertOnline();
      return await shortcutController.applyShortcut({ data });
    },
    onError: () => {
      toast.error("Failed to apply the shortcut. Please try again!");
    },
  });
}

export const shortcutMutations = {
  applyShortcut,
  reorderShortcuts,
  createShortcut,
  updateShortcut,
  deleteShortcut,
};
