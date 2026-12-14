import { LoaderButton } from "@/components/custom/loader.button";
import { ArchiveRestore } from "lucide-react";
import { toast } from "sonner";
import { ProductWithTag } from "../products.models";
import { productMutations } from "../products.mutations";

export function RestoreProductButton({ product }: { product: ProductWithTag }) {
  const mutation = productMutations.restoreProduct();

  function handleRestore() {
    mutation.mutate(
      { productId: product.id },
      {
        onSuccess: ([error]) => {
          if (error) {
            const reason = error.reason;
            switch (reason) {
              case "PRODUCT_NAME_ALREADY_EXISTS":
                toast.error(`Can't restore ${product.name}`, {
                  description: `${error.conflictingProduct.name} already uses this name or one of its aliases. Merge ${product.name} into it instead.`,
                });
                break;
              case "PRODUCT_NOT_ARCHIVED":
                toast.error("This product isn't archived.");
                break;
              case "PRODUCT_NOT_FOUND":
                toast.error("This product no longer exists.");
                break;
              case "PRODUCT_UNAUTHORIZED":
                toast.error("You do not have permission to restore this product.");
                break;
              case "PRODUCT_DB_ERROR":
                toast.error("Something went wrong restoring the product. Please try again!");
                break;
              default:
                toast.error(`Unexpected error: ${reason satisfies never}. Please try again!`);
            }
            return;
          }

          toast.success(`${product.name} is back in your products`);
        },
      },
    );
  }

  return (
    <LoaderButton
      variant="outline"
      isLoading={mutation.isPending}
      disabled={mutation.isPending}
      onClick={handleRestore}
    >
      <ArchiveRestore className="size-4" />
      <span className="@max-lg:sr-only">Restore</span>
    </LoaderButton>
  );
}
