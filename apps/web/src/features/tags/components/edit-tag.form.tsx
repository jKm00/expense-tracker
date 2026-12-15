import {
  FormCard,
  FormFooter,
  FormActions,
  FormSection,
  FormField,
  FormFieldError,
  FormFieldLabel,
} from "@/components/custom/form";

import { Button } from "@/components/ui/button";

import { Input } from "@/components/ui/input";
import { zodResolver } from "@hookform/resolvers/zod";
import { RefreshCcw, Tag as TagIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { updateTagSchema } from "../tags.dtos";
import { Tag } from "../tags.models";
import { tagsMutations } from "../tags.mutations";
import { TagBadge } from "./tag";
import { tagUtils } from "../tags.utils";

function toFormValues(tag: Tag) {
  return { tagId: tag.id, name: tag.name, color: tag.color ?? undefined };
}

export function useEditTagForm(tag: Tag, onSaved?: () => void) {
  const [submitError, setSubmitError] = useState<string | null>(null);
  const mutation = tagsMutations.updateTag();
  const form = useForm({
    resolver: zodResolver(updateTagSchema),
    defaultValues: toFormValues(tag),
  });
  const { reset } = form;

  // After a save the cache holds the new version: make it the saved state.
  useEffect(() => {
    reset(toFormValues(tag));
  }, [tag, reset]);

  const onSubmit = form.handleSubmit((data) => {
    setSubmitError(null);
    mutation.mutate(data, {
      onSuccess: ([err]) => {
        if (err) {
          let message: string;
          const reason = err.reason;
          switch (reason) {
            case "TAG_NOT_FOUND":
              message =
                "Tag was not found and could therefore not be updated...";
              break;
            case "TAG_UNATHORIZED":
              message = "You do not have permission to update this tag...";
              break;
            case "TAG_ALREADY_EXISTS":
              message =
                "A tag with the provided name already exists. Please choose another name!";
              break;
            case "TAG_DB_ERROR":
            case "TAG_NOT_RETURNED":
              message =
                "Something unexpected happened when trying to update the tag. Please try again!";
              break;
            default:
              message = `Unexpected error: ${reason satisfies never}. Please try again!`;
          }
          setSubmitError(message);
          toast.error(message);
          return;
        }
        toast.success("Tag updated!");
        onSaved?.();
      },
      onError: () => {
        setSubmitError(
          "Tag could not be saved. Check your connection and try again.",
        );
      },
    });
  });

  function discardChanges() {
    reset(toFormValues(tag));
    setSubmitError(null);
  }

  return { form, mutation, submitError, onSubmit, discardChanges };
}

export function EditTagFields({
  form,
}: {
  form: ReturnType<typeof useEditTagForm>["form"];
}) {
  const {
    register,
    setValue,
    watch,
    formState: { errors },
  } = form;
  const color = watch("color") || undefined;
  const hexValues = useMemo(() => {
    if (!color) return { border: undefined, bg: undefined, text: undefined };
    return { border: `${color}40`, bg: `${color}10`, text: color };
  }, [color]);

  return (
    <>
      <FormField>
        <FormFieldLabel required htmlFor="edit-tag-name">Tag name</FormFieldLabel>
        <Input
          id="edit-tag-name"
          aria-invalid={!!errors.name}
          {...register("name")}
          placeholder="Grocery, Meat..."
        />
        <FormFieldError>{errors.name?.message}</FormFieldError>
      </FormField>
      <FormField>
        <FormFieldLabel htmlFor="edit-tag-color">
          Color
        </FormFieldLabel>
        <div className="flex gap-2">
          <Input
            id="edit-tag-color"
            readOnly
            aria-invalid={!!errors.color}
            {...register("color")}
            placeholder="Default color"
            className="border-muted"
            style={{
              borderColor: hexValues.border,
              color: hexValues.text,
              backgroundColor: hexValues.bg,
            }}
          />
          <Button
            type="button"
            aria-label="Generate tag color"
            onClick={() =>
              setValue("color", tagUtils.generateRandomHex(), {
                shouldDirty: true,
              })
            }
            variant="outline"
            size="icon"
            className="shrink-0"
          >
            <RefreshCcw className="size-4" />
          </Button>
        </div>
        <TagBadge
          variant="outline"
          tag={{ color: color ?? null }}
          className="max-w-full"
        >
          <span className="truncate">
            {watch("name")?.trim() || "Tag name"}
          </span>
        </TagBadge>
        <FormFieldError>{errors.color?.message}</FormFieldError>
      </FormField>
    </>
  );
}

export function EditTagForm({ tag }: { tag: Tag }) {
  const { form, mutation, submitError, onSubmit, discardChanges } =
    useEditTagForm(tag);
  const { isDirty } = form.formState;
  return (
    <FormCard onSubmit={onSubmit}>
      <FormSection icon={TagIcon} title="Tag details">
        <EditTagFields form={form} />
      </FormSection>
      <FormFooter>
        <FormActions
          cancelDisabled={!isDirty}
          pending={mutation.isPending}
          disabled={!isDirty}
          onCancel={discardChanges}
          cancelLabel="Discard"
          error={submitError}
        >
          Save changes
        </FormActions>
      </FormFooter>
    </FormCard>
  );
}
