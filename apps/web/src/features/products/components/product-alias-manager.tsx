import { AliasManager } from "@/components/custom/alias-manager";
import type { ProductWithDetails } from "../products.models";
import { productMutations } from "../products.mutations";

function getAliasErrorMessage(reason: string): string {
  switch (reason) {
    case "PRODUCT_ALIAS_ALREADY_EXISTS":
      return "This alias already exists for a product";
    case "PRODUCT_ALIAS_EQUALS_CANONICAL":
      return "Alias cannot be the same as product name";
    case "PRODUCT_ALIAS_NOT_FOUND":
      return "Alias no longer exists";
    case "PRODUCT_UNAUTHORIZED":
      return "You do not have permission to modify this alias";
    default:
      return "Failed to save alias. Please try again!";
  }
}

export function ProductAliasManager({
  product,
  onDirtyChange,
}: {
  product: ProductWithDetails;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const addMutation = productMutations.addProductAlias();
  const updateMutation = productMutations.updateProductAlias();
  const deleteMutation = productMutations.deleteProductAlias();

  return (
    <AliasManager
      aliases={product.aliases}
      noun="product"
      placeholder="Whole milk, Skim milk..."
      emptyMessage="Add alternate names, receipt labels, or common misspellings so this product is easier to find."
      onAdd={(name, onSettled) =>
        addMutation.mutate(
          { productId: product.id, name },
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
