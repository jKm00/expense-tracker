import { useMutation } from "@tanstack/react-query";
import {
  AddTagAliasDTO,
  AddTagDTO,
  DeleteTagAliasDTO,
  DeleteTagDTO,
  UpdateTagAliasDTO,
  UpdateTagDTO,
} from "./tags.dtos";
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

function addTagAlias() {
  return useMutation({
    mutationFn: async (data: AddTagAliasDTO) => {
      assertOnline();
      return await tagsController.addTagAlias({ data });
    },
    onError: () => {
      toast.error(
        "Something unexpected happened when trying to add the alias. Please try again!",
      );
    },
  });
}

function updateTagAlias() {
  return useMutation({
    mutationFn: async (data: UpdateTagAliasDTO) => {
      assertOnline();
      return await tagsController.updateTagAlias({ data });
    },
    onError: () => {
      toast.error(
        "Something unexpected happened when trying to update the alias. Please try again!",
      );
    },
  });
}

function deleteTagAlias() {
  return useMutation({
    mutationFn: async (data: DeleteTagAliasDTO) => {
      assertOnline();
      return await tagsController.deleteTagAlias({ data });
    },
    onError: () => {
      toast.error(
        "Something unexpected happened when trying to delete the alias. Please try again!",
      );
    },
  });
}

export const tagsMutations = {
  createTag,
  updateTag,
  deleteTag,
  addTagAlias,
  updateTagAlias,
  deleteTagAlias,
};
