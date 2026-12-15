import { LoaderButton } from "@/components/custom/loader.button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { AlertTriangle, Info } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ProductWithTag } from "../products.models";
import { productMutations } from "../products.mutations";
import { productQueries } from "../products.queries";

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

/**
 * Deletes an archived product for good. While anything still uses the
 * product, the dialog only explains how to free it up (the server refuses
 * the delete too).
 */
export function DeleteProductPermanentlyDialog({
  product,
  children,
}: {
  product: ProductWithTag;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button variant="destructive">{children}</Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        {open ? (
          <DeleteProductPermanentlyContent
            product={product}
            onDone={() => setOpen(false)}
          />
        ) : null}
      </AlertDialogContent>
    </AlertDialog>
  );
}

function DeleteProductPermanentlyContent({
  product,
  onDone,
}: {
  product: ProductWithTag;
  onDone: () => void;
}) {
  const navigate = useNavigate();
  const mutation = productMutations.deleteProductPermanently();
  const { data, error: unexpectedError, isPending } = useQuery({
    ...productQueries.getProductUsageOptions(product.id),
    // Always check against the latest data before offering the delete
    staleTime: 0,
  });

  if (isPending) {
    return (
      <>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete &lsquo;{product.name}&rsquo; permanently?</AlertDialogTitle>
          <AlertDialogDescription>Checking where this product is used…</AlertDialogDescription>
        </AlertDialogHeader>
        <Skeleton className="h-9 w-full" />
      </>
    );
  }

  const [expectedError, usage] = data ?? [null, null];
  if (unexpectedError || expectedError || !usage) {
    let message =
      "Couldn't check where this product is used, so it can't be deleted right now. Please try again!";
    if (expectedError) {
      const reason = expectedError.reason;
      switch (reason) {
        case "PRODUCT_NOT_FOUND":
          message = "This product no longer exists.";
          break;
        case "PRODUCT_UNAUTHORIZED":
          message = "You do not have permission to delete this product.";
          break;
        case "PRODUCT_DB_ERROR":
          break;
        default:
          message = `Unexpected error: ${reason satisfies never}. Please try again!`;
      }
    }
    return (
      <>
        <AlertDialogHeader>
          <AlertDialogTitle>Can&apos;t delete &lsquo;{product.name}&rsquo; right now</AlertDialogTitle>
          <AlertDialogDescription>{message}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Close</AlertDialogCancel>
        </AlertDialogFooter>
      </>
    );
  }

  if (usage.total > 0) {
    const uses = [
      usage.transactions > 0 && plural(usage.transactions, "transaction"),
      usage.recurring > 0 && plural(usage.recurring, "recurring item"),
      usage.shoppingListItems > 0 && plural(usage.shoppingListItems, "shopping list item"),
      usage.shortcuts > 0 && plural(usage.shortcuts, "shortcut"),
    ].filter(Boolean);

    return (
      <>
        <AlertDialogHeader>
          <div className="flex size-10 items-center justify-center rounded-full bg-muted">
            <Info className="size-5 text-muted-foreground" />
          </div>
          <AlertDialogTitle>&lsquo;{product.name}&rsquo; is still in use</AlertDialogTitle>
          <AlertDialogDescription>
            It&apos;s used by {uses.join(", ")}. Deleting it would remove those
            from your history, so it can&apos;t be deleted yet.
          </AlertDialogDescription>
          <AlertDialogDescription>
            Merge it into another product to move everything there. You can tick
            &ldquo;Delete afterwards&rdquo; in the merge dialog, or delete it here
            once nothing uses it.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Understood</AlertDialogCancel>
        </AlertDialogFooter>
      </>
    );
  }

  function handleDelete() {
    mutation.mutate(
      { productId: product.id },
      {
        onSuccess: ([error]) => {
          if (error) {
            let message: string;
            const reason = error.reason;
            switch (reason) {
              case "PRODUCT_IN_USE":
                message =
                  "This product is used again. Merge it into another product first.";
                break;
              case "PRODUCT_NOT_ARCHIVED":
                message = "Only archived products can be deleted permanently.";
                break;
              case "PRODUCT_NOT_FOUND":
                message = "This product no longer exists.";
                break;
              case "PRODUCT_UNAUTHORIZED":
                message = "You do not have permission to delete this product.";
                break;
              case "PRODUCT_DB_ERROR":
                message =
                  "Something went wrong deleting the product. Please try again!";
                break;
              default:
                message = `Unexpected error: ${reason satisfies never}. Please try again!`;
            }
            toast.error(message);
            return;
          }

          toast.success(`${product.name} was deleted`);
          onDone();
          navigate({
            to: "/dashboard/products",
            search: true,
            resetScroll: false,
            replace: true,
            ignoreBlocker: true,
          });
        },
      },
    );
  }

  return (
    <>
      <AlertDialogHeader>
        <div className="flex size-10 items-center justify-center rounded-full bg-destructive/10">
          <AlertTriangle className="size-5 text-destructive" />
        </div>
        <AlertDialogTitle>Delete &lsquo;{product.name}&rsquo; permanently?</AlertDialogTitle>
        <AlertDialogDescription>
          Nothing uses this product anymore. It will be removed for good, along
          with its tags and aliases. This can&apos;t be undone.
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>Keep product</AlertDialogCancel>
        <LoaderButton
          variant="destructive"
          size="sm"
          isLoading={mutation.isPending}
          disabled={mutation.isPending}
          onClick={handleDelete}
        >
          Delete permanently
        </LoaderButton>
      </AlertDialogFooter>
    </>
  );
}
