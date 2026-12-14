import { LoaderButton } from "@/components/custom/loader.button";
import { ProductSelect } from "@/components/custom/product-select";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { TriangleAlert } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ProductWithTag } from "../products.models";
import { productMutations } from "../products.mutations";
import { productQueries } from "../products.queries";

export function MergeProductDialog({
  product,
  children,
}: {
  product: ProductWithTag;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">{children}</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Merge &lsquo;{product.name}&rsquo; into another product</DialogTitle>
          <DialogDescription>
            All purchases, recurring items, shortcuts and shopping list items
            move to the product you pick. Its tags and aliases are added there,
            &lsquo;{product.name}&rsquo; becomes an alias, and this product is
            archived.
          </DialogDescription>
        </DialogHeader>
        {open ? (
          <MergeProductForm product={product} onDone={() => setOpen(false)} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function MergeProductForm({
  product,
  onDone,
}: {
  product: ProductWithTag;
  onDone: () => void;
}) {
  const navigate = useNavigate();
  const [target, setTarget] = useState<ProductWithTag | null>(null);
  const [deleteSource, setDeleteSource] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const mutation = productMutations.mergeProducts();
  const { data, error: unexpectedError, isPending } = useQuery(
    productQueries.getProductsOptions(),
  );

  const [expectedError, products] = data ?? [null, null];
  const otherProducts = useMemo(
    () => products?.filter((p) => p.id !== product.id) ?? [],
    [products, product.id],
  );

  function handleSelect(selected: ProductWithTag) {
    setSubmitError(null);
    // ProductSelect offers "Create" for unknown names; merging needs an existing product
    setTarget(selected.id ? selected : null);
  }

  function handleMerge() {
    if (!target) return;

    mutation.mutate(
      { sourceProductId: product.id, targetProductId: target.id, deleteSource },
      {
        onSuccess: ([error, result]) => {
          if (error) {
            let message: string;
            const reason = error.reason;
            switch (reason) {
              case "PRODUCT_MERGE_SAME_PRODUCT":
                message = "Pick a different product to merge into.";
                break;
              case "PRODUCT_NOT_FOUND":
                message =
                  "One of the products no longer exists. Refresh and try again.";
                break;
              case "PRODUCT_UNAUTHORIZED":
                message = "You do not have permission to merge these products!";
                break;
              case "PRODUCT_DB_ERROR":
              case "UNEXPECTED_DB_ERROR":
                message =
                  "Something went wrong merging the products. Nothing was changed. Please try again!";
                break;
              default:
                message = `Unexpected error: ${reason satisfies never}. Please try again!`;
            }
            setSubmitError(message);
            return;
          }

          const skipped = result.skippedAliasNames;
          toast.success(`Merged into ${target.name}`, {
            description: [
              deleteSource
                ? `${product.name} was deleted.`
                : `${product.name} is in your archived products.`,
              skipped.length > 0
                ? `Not added as aliases, since other products already use them: ${skipped.join(", ")}.`
                : null,
            ]
              .filter(Boolean)
              .join(" "),
          });
          onDone();
          navigate({
            to: "/dashboard/products/$id",
            params: { id: target.id },
            replace: true,
          });
        },
      },
    );
  }

  let picker: React.ReactNode;
  if (isPending) {
    picker = <Skeleton className="h-11 w-full md:h-9" />;
  } else if (unexpectedError || expectedError) {
    picker = (
      <p className="text-sm text-destructive">
        Couldn&apos;t load your products. Close the dialog and try again.
      </p>
    );
  } else {
    picker = (
      <ProductSelect products={otherProducts} onValueChange={handleSelect} />
    );
  }

  return (
    <>
      <div className="my-2 space-y-2">
        <p className="text-sm font-medium">Merge into</p>
        {picker}
        {submitError ? (
          <p className="text-xs text-destructive">{submitError}</p>
        ) : null}
      </div>
      <div className="flex items-start gap-2">
        <Checkbox
          id="merge-delete-source"
          className="mt-0.5"
          checked={deleteSource}
          onCheckedChange={(checked) => setDeleteSource(checked === true)}
        />
        <Label htmlFor="merge-delete-source" className="block font-normal leading-snug">
          Delete &lsquo;{product.name}&rsquo; afterwards
          <span className="mt-0.5 block text-xs text-muted-foreground">
            Nothing uses it after the merge. Otherwise it stays in your archived
            products.
          </span>
        </Label>
      </div>
      <MergeWarning>
        {target
          ? `Everything moves to ${target.name} for good. There is no way to split ${product.name} back out afterwards.`
          : `Everything moves to the product you pick for good. There is no way to split ${product.name} back out afterwards.`}
      </MergeWarning>
      <DialogFooter>
        <DialogClose asChild>
          <Button variant="outline" size="sm">
            Keep separate
          </Button>
        </DialogClose>
        <LoaderButton
          size="sm"
          isLoading={mutation.isPending}
          disabled={!target || mutation.isPending}
          onClick={handleMerge}
        >
          {target ? `Merge into ${target.name}` : "Merge product"}
        </LoaderButton>
      </DialogFooter>
    </>
  );
}

function MergeWarning({ children }: { children: React.ReactNode }) {
  return (
    <Alert variant="destructive" className="border-destructive/30 bg-destructive/5">
      <TriangleAlert />
      <AlertTitle>This can&apos;t be undone</AlertTitle>
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  );
}
