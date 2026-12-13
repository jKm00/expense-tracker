import { assertOnline } from "@/lib/offline-guard";
import { useMutation } from "@tanstack/react-query";
import {
  CreateIntegrationTokenDTO,
  RevokeIntegrationTokenDTO,
} from "./integration.dtos";
import { integrationController } from "./integration.controller";
import { toast } from "sonner";

function createIntegrationToken() {
  return useMutation({
    mutationFn: async (data: CreateIntegrationTokenDTO) => {
      assertOnline();
      return await integrationController.createIntegrationToken({ data });
    },
    onError: () => {
      toast.error("Failed to create integration token. Please try again!");
    },
  });
}

function revokeIntegrationToken() {
  return useMutation({
    mutationFn: async (data: RevokeIntegrationTokenDTO) => {
      assertOnline();
      return await integrationController.revokeIntegrationToken({ data });
    },
    onError: () => {
      toast.error("Failed to revoke integration token. Please try again!");
    },
  });
}

export const integrationMutations = {
  createIntegrationToken,
  revokeIntegrationToken,
};
