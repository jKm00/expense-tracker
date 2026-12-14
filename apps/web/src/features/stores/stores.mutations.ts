import { assertOnline } from "@/lib/offline-guard";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { storeController } from "./stores.controller";
import { DeleteStoreAliasDTO, MergeStoresDTO } from "./stores.dtos";

function mergeStores() {
  return useMutation({
    mutationFn: async (data: MergeStoresDTO) => {
      assertOnline();
      return await storeController.mergeStores({ data });
    },
    onError: () => {
      toast.error(
        "Something unexpected happened trying to merge your stores. Please try again!",
      );
    },
  });
}

function deleteStoreAlias() {
  return useMutation({
    mutationFn: async (data: DeleteStoreAliasDTO) => {
      assertOnline();
      return await storeController.deleteStoreAlias({ data });
    },
    onError: () => {
      toast.error(
        "Something unexpected happened trying to remove the alias. Please try again!",
      );
    },
  });
}

export const storeMutations = {
  mergeStores,
  deleteStoreAlias,
};
