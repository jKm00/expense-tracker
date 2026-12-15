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
import { AlertTriangle } from "lucide-react";
import { LoaderButton } from "@/components/custom/loader.button";
import { toast } from "sonner";
import { productMutations } from "../products.mutations";
import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";

export function DeleteProductDialog({
  productId,
  children,
}: {
  productId: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  const mutation = productMutations.deleteProduct();

  function handleDelete() {
    mutation.mutate(
      {
        productId,
      },
      {
        onSuccess: (res) => {
          const [err] = res;
          if (err) {
            let message: string;
            const reason = err.reason;
            switch (reason) {
              case "PRODUCT_NOT_FOUND":
                message =
                  "Product was not found and was therefore not deleted...";
                break;
              case "PRODUCT_UNAUTHORIZED":
                message =
                  "You do not have permission to delete this product!";
                break;
              case "PRODUCT_DELETE_FAILED":
              case "PRODUCT_DB_ERROR":
              case "UNEXPECTED_DB_ERROR":
                message =
                  "Something unexpected happened when trying to delete the product. Please try again!";
                break;
              default:
                message = `Unexpected error: ${reason satisfies never}. Please try again!`;
            }
            toast.error(message);
          } else {
            toast.success("Product archived", {
              description: "Find it in the Archived tab on the products page.",
            });
            setOpen(false);
            navigate({
              to: "/dashboard/products",
              search: true,
              resetScroll: false,
              replace: true,
              ignoreBlocker: true,
            });
          }
        },
      },
    );
  }

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button variant="destructive">{children}</Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <div className="flex size-10 items-center justify-center rounded-full bg-destructive/10">
            <AlertTriangle className="size-5 text-destructive" />
          </div>
          <AlertDialogTitle>Delete product?</AlertDialogTitle>
          <AlertDialogDescription>
            The product isn&apos;t fully deleted, only archived. It disappears
            from your product lists and pickers, but past purchases keep it so
            your history stays correct. You&apos;ll find it in the Archived tab
            on the products page.
          </AlertDialogDescription>
          <AlertDialogDescription>
            To remove it from your history too, merge it into another product
            instead. Its purchases then move there.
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
            Delete product
          </LoaderButton>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
