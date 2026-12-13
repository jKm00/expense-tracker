import { useMutation } from "@tanstack/react-query";
import { AddTagDTO, DeleteTagDTO, UpdateTagDTO } from "./tags.dtos";
import { assertOnline } from "@/lib/offline-guard";
import { tagsController } from "./tags.controller";
import { toast } from "sonner";

function createTag() {
  return useMutation({
    mutationFn: async (data: AddTagDTO) => {
      assertOnline();
      return await tagsController.addTag({ data });
    },
    onError: () => {
      toast.error(
        "Something unexpected happened when saving the tag. Please try again!",
      );
    },
  });
}

function updateTag() {
  return useMutation({
    mutationFn: async (data: UpdateTagDTO) => {
      assertOnline();
      return await tagsController.updateTag({ data });
    },
    onError: () => {
      toast.error(
        "Something unexpected happened when updating the tag. Please try again!",
      );
    },
  });
}

function deleteTag() {
  return useMutation({
    mutationFn: async (data: DeleteTagDTO) => {
      assertOnline();
      return await tagsController.deleteTag({ data });
    },
    onError: () => {
      toast.error(
        "Something unexpected happened when trying to delete the tag. Please try again!",
      );
    },
  });
}

export const tagsMutations = {
  createTag,
  updateTag,
  deleteTag,
};
