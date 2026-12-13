import { assertOnline } from "@/lib/offline-guard";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { homeController } from "./home.controller";
import { SaveHomeConfigDTO } from "./home.dtos";

function saveHomeConfig() {
  return useMutation({
    mutationFn: async (data: SaveHomeConfigDTO) => {
      assertOnline();
      return await homeController.saveHomeConfig({ data });
    },
    onError: () => {
      toast.error("Failed to save home layout. Please try again!");
    },
  });
}

export const homeMutations = {
  saveHomeConfig,
};
