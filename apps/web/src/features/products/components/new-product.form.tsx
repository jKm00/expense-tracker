import { Card } from "@/components/ui/card";
import {
  FormCard,
  FormFooter,
  FormSection,
  FormActions,
  FormField,
  FormFieldError,
  FormFieldLabel,
} from "@/components/custom/form";
import { Input } from "@/components/ui/input";
import { Tag } from "@/features/tags/tags.models";
import { tagsQueries } from "@/features/tags/tags.queries";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Plus, Check, Package, Tags } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { productMutations } from "../products.mutations";
import { toast } from "sonner";
import { useNavigate } from "@tanstack/react-router";
import { productSchema } from "../products.validators";
import { TagBadge } from "@/features/tags/components/tag";

export function NewProductForm() {
  const {
    data: [tagsError, tagsResult],
    error: loadError,
  } = useSuspenseQuery(tagsQueries.getTagsOptions());

  const navigate = useNavigate();
  const mutation = productMutations.createProduct();

  const [selectedTags, setSelectedTags] = useState<Tag[]>([]);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [tagSearch, setTagSearch] = useState("");
  const tags = tagsResult ?? [];
  const query = tagSearch.trim().toLowerCase();
  const visibleTags = tags.filter((tag) =>
    tag.name.toLowerCase().includes(query),
  );
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm({
    mode: "onBlur",
    resolver: zodResolver(productSchema),
  });
  const productName = watch("name");
  const canSubmit = Boolean(productName?.trim());

  const onSubmit = handleSubmit((data) => {
    setSubmitError(null);
    mutation.mutate(
      {
        product: {
          name: data.name,
        },
        tagIds:
          selectedTags.length > 0 ? selectedTags.map((t) => t.id) : undefined,
      },
      {
        onSuccess: (res) => {
          const [error] = res;
          if (error) {
            let message: string;
            const reason = error.reason;
            switch (reason) {
              case "PRODUCT_NOT_RETURNED":
              case "UNEXPECTED_DB_ERROR":
                message =
                  "Failed to save product to database. Please try again!";
                break;
              case "TAG_NOT_FOUND":
              case "TAG_UNATHORIZED":
              case "TAG_DB_ERROR":
                message =
                  "Could not use the selected tags. Check them and try again.";
                break;
              case "PRODUCT_NOT_FOUND":
              case "PRODUCT_UNAUTHORIZED":
              case "PRODUCT_DB_ERROR":
                message = "Could not save this product. Please try again.";
                break;
              default:
                message = `Unexpected error: ${reason satisfies never}`;
            }
            setSubmitError(message);
            toast.error(message);
          } else {
            navigate({
              to: "/dashboard/products",
            });
          }
        },
        onError: () => {
          setSubmitError(
            "Product could not be saved. Check your connection and try again.",
          );
        },
      },
    );
  });

  function addTag(tag: Tag) {
    setSelectedTags((prev) => [...prev, tag]);
  }

  function removeTag(tag: Tag) {
    setSelectedTags((prev) => prev.filter((t) => t.id !== tag.id));
  }

  return (
    <div className="space-y-4">
      <FormCard onSubmit={onSubmit}>
        <FormSection title="Product details" icon={Package}>
          <FormField>
            <FormFieldLabel required htmlFor="product-name">Product name</FormFieldLabel>
            <Input
              id="product-name"
              aria-invalid={!!errors.name}
              {...register("name")}
              placeholder="Milk"
            />
            <FormFieldError>{errors.name?.message}</FormFieldError>
          </FormField>
        </FormSection>
        <FormFooter>
          <FormActions
            onCancel={() => navigate({ to: "/dashboard/products" })}
            pending={mutation.isPending}
            disabled={!canSubmit}
            error={submitError}
          >
            Create product
          </FormActions>
        </FormFooter>
      </FormCard>
      <Card>
        <FormSection title="Tags" icon={Tags}>
          {tagsError || loadError ? (
            <FormFieldError>
              Could not load tags. Reload to try again.
            </FormFieldError>
          ) : tags.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No tags yet. You can add tags later.
            </p>
          ) : (
            <>
              <Input
                type="search"
                aria-label="Search tags"
                placeholder="Search tags..."
                value={tagSearch}
                onChange={(e) => setTagSearch(e.target.value)}
              />
              <div className="flex flex-wrap gap-2">
                {!visibleTags.length && (
                  <p className="text-sm text-muted-foreground">
                    No tags match your search.
                  </p>
                )}
                {visibleTags.map((tag) => {
                  const selected = selectedTags.some((t) => t.id === tag.id);
                  const Icon = selected ? Check : Plus;
                  return (
                    <TagBadge
                      key={tag.id}
                      tag={tag}
                      variant="outline"
                      className="cursor-pointer px-3 py-1.5 aria-pressed:ring-1 aria-pressed:ring-current"
                      aria-pressed={selected}
                      onClick={() => (selected ? removeTag(tag) : addTag(tag))}
                    >
                      <Icon />
                      {tag.name}
                    </TagBadge>
                  );
                })}
              </div>
            </>
          )}
        </FormSection>
      </Card>
    </div>
  );
}
