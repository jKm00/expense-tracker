import { AliasManager } from "@/components/custom/alias-manager";
import type { TagWithAliases } from "../tags.models";
import { tagsMutations } from "../tags.mutations";

type AliasErrorReason =
  | "TAG_ALIAS_ALREADY_EXISTS"
  | "TAG_ALIAS_EQUALS_NAME"
  | "TAG_ALIAS_INVALID"
  | "TAG_ALIAS_NOT_FOUND"
  | "TAG_ALIAS_NOT_RETURNED"
  | "TAG_NOT_FOUND"
  | "TAG_UNATHORIZED"
  | "TAG_DB_ERROR";

function getAliasErrorMessage(reason: AliasErrorReason): string {
  switch (reason) {
    case "TAG_ALIAS_ALREADY_EXISTS":
      return "This tag already has that alias";
    case "TAG_ALIAS_EQUALS_NAME":
      return "Alias cannot be the same as the tag name";
    case "TAG_ALIAS_INVALID":
      return "Alias must contain at least one letter or number";
    case "TAG_ALIAS_NOT_FOUND":
      return "Alias no longer exists";
    case "TAG_NOT_FOUND":
      return "This tag no longer exists";
    case "TAG_UNATHORIZED":
      return "You do not have permission to modify this tag";
    case "TAG_ALIAS_NOT_RETURNED":
    case "TAG_DB_ERROR":
      return "Failed to save alias. Please try again!";
    default:
      return `Unexpected error: ${reason satisfies never}. Please try again!`;
  }
}

export function TagAliasManager({
  tag,
  onDirtyChange,
}: {
  tag: TagWithAliases;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const addMutation = tagsMutations.addTagAlias();
  const updateMutation = tagsMutations.updateTagAlias();
  const deleteMutation = tagsMutations.deleteTagAlias();

  return (
    <AliasManager
      aliases={tag.aliases}
      noun="tag"
      placeholder="Food, Supermarket..."
      emptyMessage="Add alternate names or common misspellings so this tag is easier to find."
      onAdd={(name, onSettled) =>
        addMutation.mutate(
          { tagId: tag.id, name },
          {
            onSuccess: ([error]) =>
              onSettled(error ? getAliasErrorMessage(error.reason) : null),
          },
        )
      }
      onUpdate={(aliasId, name, onSettled) =>
        updateMutation.mutate(
          { aliasId, name },
          {
            onSuccess: ([error]) =>
              onSettled(error ? getAliasErrorMessage(error.reason) : null),
          },
        )
      }
      onDelete={(aliasId, onSettled) =>
        deleteMutation.mutate(
          { aliasId },
          {
            onSuccess: ([error]) =>
              onSettled(error ? getAliasErrorMessage(error.reason) : null),
          },
        )
      }
      isAdding={addMutation.isPending}
      isUpdating={updateMutation.isPending}
      isDeleting={deleteMutation.isPending}
      onDirtyChange={onDirtyChange}
    />
  );
}
