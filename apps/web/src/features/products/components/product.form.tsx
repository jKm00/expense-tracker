import {
  FormCard,
  FormFooter,
  FormActions,
  FormSection,
  FormField,
  FormFieldError,
  FormFieldLabel,
} from "@/components/custom/form";
import { Package } from "lucide-react";
import { Input } from "@/components/ui/input";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import type { ProductWithDetails } from "../products.models";
import { productMutations } from "../products.mutations";
import { productSchema } from "../products.validators";

function getProductErrorMessage(reason: string): string {
  switch (reason) {
    case "PRODUCT_NOT_FOUND":
      return "Product was not found and could therefore not be updated";
    case "PRODUCT_UNAUTHORIZED":
      return "You do not have permissions to update this product";
    case "PRODUCT_UPDATE_FAILED":
      return "Failed to update product, please try again!";
    case "PRODUCT_NAME_ALREADY_EXISTS":
      return "A product with this name already exists";
    case "PRODUCT_DB_ERROR":
    case "UNEXPECTED_DB_ERROR":
      return "Failed when trying to save to database. Please try again!";
    default:
      return "Something unexpected happened. Please try again!";
  }
}

export function ProductForm({
  product,
  onDirtyChange,
}: {
  product: ProductWithDetails;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors, isDirty },
    reset,
    setError,
    clearErrors,
  } = useForm({
    resolver: zodResolver(productSchema),
    defaultValues: {
      name: product.name,
    },
  });

  const updateMutation = productMutations.updateProduct();

  useEffect(() => {
    reset({ name: product.name });
  }, [product.name, reset]);

  const onSubmit = handleSubmit((data) => {
    clearErrors("name");
    updateMutation.mutate(
      {
        productId: product.id,
        ...data,
      },
      {
        onError: () =>
          setError("name", {
            message:
              "Could not save this product. Check your connection and try again.",
          }),
        onSuccess: ([error, updatedProduct]) => {
          if (error) {
            const message = getProductErrorMessage(error.reason);
            setError("name", { message });
            toast.error(message);
            return;
          }

          reset({ name: updatedProduct?.name ?? data.name });
          toast.success("Product updated!");
        },
      },
    );
  });

  function handleDiscardName() {
    reset({ name: product.name });
    clearErrors("name");
  }

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  return (
    <FormCard onSubmit={onSubmit}>
      <FormSection title="Product details" icon={Package}>
        <FormField>
          <FormFieldLabel required htmlFor="edit-product-name">
            Product name
          </FormFieldLabel>
          <Input
            id="edit-product-name"
            aria-invalid={!!errors.name}
            {...register("name")}
            placeholder="White Monster, Potato..."
          />
          <FormFieldError>{errors.name?.message}</FormFieldError>
        </FormField>
      </FormSection>
      <FormFooter>
        <FormActions
          cancelDisabled={!isDirty}
          onCancel={handleDiscardName}
          cancelLabel="Discard"
          pending={updateMutation.isPending}
          disabled={!isDirty}
        >
          Save changes
        </FormActions>
      </FormFooter>
    </FormCard>
  );
}
