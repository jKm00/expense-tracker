import type { RefObject } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { UnexpectedError } from "@/components/custom/errors/unexpected-error";
import { FormField, FormFieldLabel } from "@/components/custom/form";
import { Skeleton } from "@/components/ui/skeleton";
import { TagSelect } from "@/features/tags/components/tag.select";
import { tagsQueries } from "@/features/tags/tags.queries";
import type { ReportTagFilter } from "../report.dtos";

/** Narrows an explorer item down to purchases without some tags, or also carrying others. */
export function ReportItemFilter({
  itemKey,
  filter: { withTags = [], withoutTags = [] },
  onChange,
  portalContainer,
}: {
  /** The item itself, left out of the choices when it is a tag. */
  itemKey: string;
  filter: ReportTagFilter;
  onChange: (filter: ReportTagFilter) => void;
  /** The sheet it is in, so the tag menus open inside it. */
  portalContainer?: RefObject<HTMLElement | null>;
}) {
  const {
    data: [expectedError, tags],
    error: unexpectedError,
  } = useSuspenseQuery(tagsQueries.getTagsOptions());

  if (expectedError || unexpectedError) {
    return <UnexpectedError />;
  }

  // A tag can't be both required and excluded.
  const choices = (taken: string[]) =>
    tags.filter((tag) => tag.id !== itemKey && !taken.includes(tag.id));

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <FormField>
        <FormFieldLabel htmlFor="item-without-tags">Exclude tags</FormFieldLabel>
        <TagSelect
          className="w-full"
          tags={choices(withTags)}
          value={tags.filter((tag) => withoutTags.includes(tag.id))}
          onChange={(next) => onChange({ withTags, withoutTags: next.map((tag) => tag.id) })}
          id="item-without-tags"
          placeholder="Leave out a tag"
          portalContainer={portalContainer}
        />
      </FormField>
      <FormField>
        <FormFieldLabel htmlFor="item-with-tags">Only if also tagged</FormFieldLabel>
        <TagSelect
          className="w-full"
          tags={choices(withoutTags)}
          value={tags.filter((tag) => withTags.includes(tag.id))}
          onChange={(next) => onChange({ withTags: next.map((tag) => tag.id), withoutTags })}
          id="item-with-tags"
          placeholder="Add a tag"
          portalContainer={portalContainer}
        />
      </FormField>
    </div>
  );
}

export function ReportItemFilterSkeleton() {
  return (
    <div className="grid gap-3 sm:grid-cols-2" aria-hidden>
      {[0, 1].map((i) => (
        <div key={i} className="space-y-2">
          <Skeleton className="h-3.5 w-32" />
          <Skeleton className="h-9 w-full" />
        </div>
      ))}
    </div>
  );
}
