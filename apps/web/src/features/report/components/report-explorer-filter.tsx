import { useSuspenseQuery } from "@tanstack/react-query";
import { UnexpectedError } from "@/components/custom/errors/unexpected-error";
import { FormField, FormFieldLabel } from "@/components/custom/form";
import { Skeleton } from "@/components/ui/skeleton";
import { TagSelect } from "@/features/tags/components/tag.select";
import { tagsQueries } from "@/features/tags/tags.queries";
import type { ReportTagFilter } from "../report.dtos";

/** Narrows the explorer down to purchases with all of some tags and none of others. */
export function ReportExplorerFilter({
  filter: { withTags = [], withoutTags = [] },
  onChange,
}: {
  filter: ReportTagFilter;
  onChange: (filter: ReportTagFilter) => void;
}) {
  const {
    data: [expectedError, tags],
    error: unexpectedError,
  } = useSuspenseQuery(tagsQueries.getTagsOptions());

  if (expectedError || unexpectedError) {
    return <UnexpectedError />;
  }

  return (
    <div className="grid gap-3 rounded-lg border bg-muted/20 p-3 sm:grid-cols-2">
      <FormField>
        <FormFieldLabel htmlFor="explorer-with-tags">With all of these tags</FormFieldLabel>
        <TagSelect
          className="w-full"
          // A tag can't be both required and left out.
          tags={tags.filter((tag) => !withoutTags.includes(tag.id))}
          value={tags.filter((tag) => withTags.includes(tag.id))}
          onChange={(next) => onChange({ withTags: next.map((tag) => tag.id), withoutTags })}
          id="explorer-with-tags"
          placeholder="Add a tag"
        />
      </FormField>
      <FormField>
        <FormFieldLabel htmlFor="explorer-without-tags">Without any of these tags</FormFieldLabel>
        <TagSelect
          className="w-full"
          tags={tags.filter((tag) => !withTags.includes(tag.id))}
          value={tags.filter((tag) => withoutTags.includes(tag.id))}
          onChange={(next) => onChange({ withTags, withoutTags: next.map((tag) => tag.id) })}
          id="explorer-without-tags"
          placeholder="Leave out a tag"
        />
      </FormField>
    </div>
  );
}

export function ReportExplorerFilterSkeleton() {
  return (
    <div className="grid gap-3 rounded-lg border bg-muted/20 p-3 sm:grid-cols-2" aria-hidden>
      {[0, 1].map((i) => (
        <div key={i} className="space-y-2">
          <Skeleton className="h-3.5 w-32" />
          <Skeleton className="h-9 w-full" />
        </div>
      ))}
    </div>
  );
}
