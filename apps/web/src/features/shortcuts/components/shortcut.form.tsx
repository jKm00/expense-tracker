import { UnexpectedError } from "@/components/custom/errors/unexpected-error";
import {
  FormCard,
  RequiredMark,
  FormFooter,
  FormSection,
  FormRow,
  FormActions,
  FormField,
  FormFieldError,
  FormFieldLabel,
} from "@/components/custom/form";

import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";

import { productQueries } from "@/features/products/products.queries";
import { EntryTypeButtons } from "@/features/transactions/components/entry-type";
import { ShortcutTileContent } from "./shortcut-tile";
import { Zap, Package } from "lucide-react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { CreateShortcutDTO, createShortcutSchema } from "../shortcuts.dtos";
import { ShortcutWithProducts } from "../shortcuts.models";
import { shortcutMutations } from "../shortcuts.mutations";

export function ShortcutForm({
  shortcut,
}: {
  shortcut?: ShortcutWithProducts;
}) {
  const navigate = useNavigate();
  const editor = useRef<HTMLDivElement>(null);
  const createMutation = shortcutMutations.createShortcut();
  const updateMutation = shortcutMutations.updateShortcut();
  const isPending = createMutation.isPending || updateMutation.isPending;
  const [productSearch, setProductSearch] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    data: [productError, productsResult],
    error: unexpected,
  } = useSuspenseQuery(productQueries.getProductsOptions());
  const products = productsResult ?? [];

  const {
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    reset,
    formState: { errors, isDirty },
  } = useForm<CreateShortcutDTO>({
    mode: "onBlur",
    resolver: zodResolver(createShortcutSchema),
    defaultValues: {
      name: shortcut?.name ?? "",
      store: shortcut?.store ?? "",
      type: shortcut?.type ?? "expense",
      price: shortcut?.price ?? null,
      productIds: shortcut?.products.map((p) => p.id) ?? [],
    },
  });

  const selectedIds = watch("productIds");
  const filteredProducts = useMemo(() => {
    const term = productSearch.trim().toLowerCase();
    return [...products]
      .filter((p) => p.name.toLowerCase().includes(term))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [products, productSearch]);

  function toggleProduct(productId: string, checked: boolean) {
    const next = checked
      ? [...selectedIds, productId]
      : selectedIds.filter((id) => id !== productId);
    setValue("productIds", next, { shouldValidate: true, shouldDirty: true });
  }

  const onSubmit = handleSubmit((data) => {
    setSubmitError(null);
    const onSuccess = ([error]: [{ reason: string } | null, unknown]) => {
      if (error) {
        const message =
          error.reason === "SHORTCUT_NOT_FOUND"
            ? "The shortcut could not be found"
            : error.reason.startsWith("PRODUCT_")
              ? "One of the selected products could not be used"
              : "Failed to save shortcut. Please try again!";
        setSubmitError(message);
        toast.error(message);
      } else {
        toast.success(shortcut ? "Shortcut updated" : "Shortcut created");
        if (
          shortcut &&
          editor.current &&
          getComputedStyle(editor.current).display === "grid"
        )
          reset(data);
        else void navigate({ to: "/dashboard/shortcuts" });
      }
    };
    const onError = () =>
      setSubmitError(
        "Shortcut could not be saved. Check your connection and try again.",
      );

    if (shortcut) {
      updateMutation.mutate(
        { shortcutId: shortcut.id, ...data },
        { onSuccess, onError },
      );
    } else {
      createMutation.mutate(data, { onSuccess, onError });
    }
  });

  if (productError || unexpected) return <UnexpectedError />;
  const price = watch("price");
  const name = watch("name").trim();
  const missing = !name || !selectedIds.length;
  return (
    <FormCard onSubmit={onSubmit} fill>
      <div
        ref={editor}
        className={
          shortcut
            ? "flex grow flex-col gap-y-4 split:grid split:grid-rows-[auto_1fr] split:@min-[900px]:grid-rows-[auto] split:@min-[900px]:grid-cols-2 split:@min-[900px]:[&>section+section]:border-t-0 split:@min-[900px]:[&>section+section]:border-l split:@min-[900px]:[&>section+section]:pt-0"
            : "flex grow flex-col gap-4"
        }
      >
        <FormSection title="Shortcut details" icon={Zap}>
          <Controller
            name="type"
            control={control}
            render={({ field }) => (
              <EntryTypeButtons value={field.value} onChange={field.onChange} />
            )}
          />
          <FormField>
            <FormFieldLabel required htmlFor="shortcut-name">Name</FormFieldLabel>
            <Input
              id="shortcut-name"
              aria-invalid={!!errors.name}
              {...register("name")}
              placeholder="Energy drink"
            />
            <FormFieldError>{errors.name?.message}</FormFieldError>
          </FormField>
          <FormRow>
            <FormField>
              <FormFieldLabel htmlFor="shortcut-store">
                Store
              </FormFieldLabel>
              <Input
                id="shortcut-store"
                aria-invalid={!!errors.store}
                {...register("store")}
                placeholder="Store name"
              />
              <FormFieldError>{errors.store?.message}</FormFieldError>
            </FormField>
            <FormField>
              <FormFieldLabel htmlFor="shortcut-price">
                Price
              </FormFieldLabel>
              <Input
                id="shortcut-price"
                aria-invalid={!!errors.price}
                {...register("price", {
                  setValueAs: (value: string) => {
                    const trimmed = value?.trim().replace(",", ".");
                    return trimmed ? trimmed : null;
                  },
                })}
                inputMode="decimal"
                placeholder="Ask each time"
              />
              <FormFieldError>{errors.price?.message}</FormFieldError>
            </FormField>
          </FormRow>
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-muted-foreground">
              Home preview
            </p>
            <div className="flex min-h-14 items-center gap-3 rounded-lg bg-muted/50 px-3 py-2">
              <ShortcutTileContent
                preview
                shortcut={{
                  name: name || "Shortcut name",
                  type: watch("type"),
                  store: watch("store") || null,
                  price: price && Number.isFinite(Number(price)) ? price : null,
                  products: products.filter((p) => selectedIds.includes(p.id)),
                }}
              />
            </div>
          </div>
        </FormSection>
        <FormSection title={<>Products <RequiredMark /></>} icon={Package} fill>
          <p className="text-xs text-muted-foreground">
            With one product it is used directly. With several, you pick one
            each time you run the shortcut.
          </p>
          <Input
            aria-label="Search products"
            placeholder="Search products..."
            value={productSearch}
            onChange={(e) => setProductSearch(e.target.value)}
          />
          <div
            className="relative h-0 min-h-56 grow overflow-y-auto rounded-lg border border-border [scrollbar-width:thin]"
          >
            {products.length === 0 ? (
              <p className="p-3 text-sm text-muted-foreground">
                You have no products yet.{" "}
                <Link
                  to="/dashboard/products/new"
                  className="underline underline-offset-4"
                >
                  Create one
                </Link>{" "}
                first.
              </p>
            ) : filteredProducts.length === 0 ? (
              <p className="p-3 text-sm text-muted-foreground">
                No products match your search.
              </p>
            ) : (
              filteredProducts.map((product) => (
                <label
                  key={product.id}
                  className="flex min-h-11 cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-muted/50"
                >
                  <Checkbox
                    checked={selectedIds.includes(product.id)}
                    onCheckedChange={(checked) =>
                      toggleProduct(product.id, checked === true)
                    }
                  />
                  {product.name}
                </label>
              ))
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {selectedIds.length} selected
          </p>
          <FormFieldError>{errors.productIds?.message}</FormFieldError>
        </FormSection>
      </div>
      <FormFooter>
        <FormActions
          cancelDisabled={!!shortcut && !isDirty}
          pending={isPending}
          disabled={missing || (!!shortcut && !isDirty)}
          error={submitError}
          cancelLabel={shortcut ? "Discard" : "Cancel"}
          onCancel={() => {
            if (shortcut) {
              reset();
              setSubmitError(null);
            } else void navigate({ to: "/dashboard/shortcuts" });
          }}
        >
          {shortcut ? "Save changes" : "Create shortcut"}
        </FormActions>
      </FormFooter>
    </FormCard>
  );
}
