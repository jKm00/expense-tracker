import { Button } from "@/components/ui/button";
import { SplitView } from "@/components/custom/split-view";
import {
  ExpectedError,
  ExpectedErrorMessage,
  ExpectedErrorTitle,
} from "@/components/custom/errors/expected-error";
import { UnexpectedError } from "@/components/custom/errors/unexpected-error";
import {
  EmptyState,
  EmptyStateAction,
  EmptyStateMessage,
} from "@/components/custom/empty-state";
import {
  PageHeader,
  PageHeaderTitle,
  PageHeaderDescription,
  PageHeaderActions,
} from "@/components/custom/page-header";

import { SkeletonList } from "@/components/custom/skeletons/skeleton-list";
import { KpiCard } from "@/features/analytics/components/kpi-card";
import { NewTagDialog } from "@/features/tags/components/new-tag.dialog";
import { TagBadge } from "@/features/tags/components/tag";
import { tagsQueries } from "@/features/tags/tags.queries";
import { useInfiniteQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useMatch } from "@tanstack/react-router";
import {
  Hash,
  LoaderCircle,
  SquarePen,
  Star,
  Trash,
  TrendingUp,
} from "lucide-react";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { DeleteTagDialog } from "@/features/tags/components/delete-tag.dialog";
import { EditTagDialog } from "@/features/tags/components/edit-tag.dialog";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_app/dashboard/tags")({
  loader: ({ context }) => {
    void Promise.all([
      context.queryClient.prefetchQuery(tagsQueries.getTagKpisOptions()),
      context.queryClient.prefetchInfiniteQuery(
        tagsQueries.getTagListOptions(),
      ),
    ]);
  },
  component: RouteComponent,
});

function RouteComponent() {
  const detail = useMatch({
    from: "/_app/dashboard/tags/$tagId",
    shouldThrow: false,
  });

  return (
    <SplitView
      to="/dashboard/tags"
      selectedId={detail?.params.tagId}
      header={
        <PageHeader>
          <PageHeaderTitle>Tags</PageHeaderTitle>
          <PageHeaderDescription>
            Organize products with tags
          </PageHeaderDescription>
          <PageHeaderActions>
            <NewTagDialog />
          </PageHeaderActions>
        </PageHeader>
      }
      overviewLabel="Tags overview"
      overview={<Overview />}
    >
      {(wide) => (
        <Suspense fallback={<SkeletonList rows={6} />}>
          <TagContent wide={wide} />
        </Suspense>
      )}
    </SplitView>
  );
}

function TagContent({ wide }: { wide: boolean }) {
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 300);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  const {
    data: [expectedError, kpis],
    error: unexpectedError,
  } = useSuspenseQuery(tagsQueries.getTagKpisOptions());
  const {
    data: paginatedData,
    error: listUnexpectedError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isPending: isListPending,
  } = useInfiniteQuery(
    tagsQueries.getTagListOptions(debouncedSearch || undefined),
  );

  const [listExpectedError, tagPages] = useMemo(() => {
    if (!paginatedData) {
      return [null, null] as const;
    }

    const firstExpectedError = paginatedData.pages
      .map(([pageError]) => pageError)
      .find(Boolean);

    if (firstExpectedError) {
      return [firstExpectedError, null] as const;
    }

    return [
      null,
      paginatedData.pages
        .map(([, page]) => page)
        .filter(
          (
            page,
          ): page is NonNullable<(typeof paginatedData.pages)[number][1]> =>
            page !== null,
        ),
    ] as const;
  }, [paginatedData]);

  const visibleTags = useMemo(
    () => tagPages?.flatMap((page) => page.tags) ?? [],
    [tagPages],
  );

  useEffect(() => {
    const target = loadMoreRef.current;
    if (!target || !hasNextPage || isFetchingNextPage || listExpectedError) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries;
        if (entry?.isIntersecting) {
          fetchNextPage();
        }
      },
      { rootMargin: "200px" },
    );

    observer.observe(target);

    return () => observer.disconnect();
  }, [
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    listExpectedError,
    visibleTags.length,
    debouncedSearch,
  ]);

  if (unexpectedError || listUnexpectedError) {
    return <UnexpectedError />;
  }

  if (expectedError || listExpectedError) {
    let title: string;
    let message: string;

    const reason = (expectedError || listExpectedError)!.reason;
    switch (reason) {
      case "UNEXPECTED_DB_ERROR":
        title = "Database error";
        message =
          "Something went wrong trying to fetch your tags from the database. Please try again!";
        break;
      default:
        title = "Unexpected error";
        message = `Something unexpected happened: ${reason satisfies never}. Please try again!`;
        break;
    }
    return (
      <ExpectedError>
        <ExpectedErrorTitle>{title}</ExpectedErrorTitle>
        <ExpectedErrorMessage>{message}</ExpectedErrorMessage>
      </ExpectedError>
    );
  }

  return (
    <div
      className={wide ? "flex h-full flex-col gap-4" : "space-y-6 @container"}
    >
      {!wide && (
        <TagKpis
          count={kpis.count}
          averageReferences={kpis.averageReferences}
          mostUsedTagName={kpis.mostUsedTagName}
        />
      )}
      <Input
        aria-label="Search tags"
        placeholder="Search..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <div
        key={debouncedSearch}
        className={
          wide
            ? "min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-xl border bg-card [scrollbar-width:thin]"
            : undefined
        }
      >
        {!wide && (
          <h2 className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
            All tags
          </h2>
        )}
        {isListPending ? (
          <SkeletonList rows={4} />
        ) : visibleTags.length === 0 ? (
          <EmptyState icon={Hash}>
            <EmptyStateMessage>
              {debouncedSearch
                ? "No tags match your search"
                : "You have not created any tags yet. Add one to start organizing your products."}
            </EmptyStateMessage>
            {debouncedSearch ? null : (
              <EmptyStateAction>
                <NewTagDialog />
              </EmptyStateAction>
            )}
          </EmptyState>
        ) : (
          <div
            className={
              wide
                ? undefined
                : "overflow-hidden rounded-xl border border-border/60 bg-card"
            }
          >
            {visibleTags.map((tag, idx) => (
              <div
                key={tag.id}
                className={`flex items-center ${idx !== visibleTags.length - 1 ? "border-b border-border/40" : ""}`}
              >
                <Link
                  to="/dashboard/tags/$tagId"
                  params={{ tagId: tag.id }}
                  data-split-row
                  resetScroll={!wide}
                  className="flex min-w-0 flex-1 items-center justify-between gap-3 px-4 py-4 hover:bg-muted/50 aria-[current=page]:bg-primary/10 aria-[current=page]:shadow-[inset_3px_0_var(--primary)]"
                >
                  <div className="flex items-center gap-2">
                    <TagBadge tag={tag} variant="secondary">
                      {tag.name}
                    </TagBadge>
                  </div>
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {tag.products.length} ref
                    {tag.products.length !== 1 ? "s" : ""}
                  </span>
                </Link>
                {!wide && (
                  <div className="flex gap-1">
                    <EditTagDialog tag={tag}>
                      <SquarePen className="size-4" />
                      <span className="sr-only">Edit tag {tag.name}</span>
                    </EditTagDialog>
                    <DeleteTagDialog tag={tag}>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="size-8 p-0 text-destructive hover:text-destructive"
                      >
                        <Trash className="size-4" />
                        <span className="sr-only">Delete tag {tag.name}</span>
                      </Button>
                    </DeleteTagDialog>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
        <div
          ref={loadMoreRef}
          className={
            wide && !hasNextPage
              ? "hidden"
              : "flex min-h-10 items-center justify-center"
          }
        >
          {isListPending ? null : isFetchingNextPage ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <LoaderCircle className="size-4 animate-spin" />
              Loading more tags...
            </div>
          ) : visibleTags.length > 0 && !hasNextPage ? (
            <p className="text-sm text-muted-foreground">
              You have reached the end of the tag list.
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function TagKpis({
  count,
  averageReferences,
  mostUsedTagName,
}: {
  count: number;
  averageReferences: number;
  mostUsedTagName: string | null;
}) {
  return (
    <div className="grid gap-3 @md:grid-cols-2 @xl:grid-cols-3">
      <KpiCard
        title="Count"
        subtitle="Total tags"
        value={`${count}`}
        icon={Hash}
      />
      <KpiCard
        title="References"
        subtitle="Average per tag"
        value={`${averageReferences}`}
        icon={TrendingUp}
      />
      <div className="@md:col-span-2 @xl:col-span-1">
        <KpiCard
          title="Most used"
          subtitle="Top tag"
          value={mostUsedTagName || "-"}
          icon={Star}
        />
      </div>
    </div>
  );
}

function Overview() {
  const {
    data: [error, kpis],
    error: unexpected,
  } = useSuspenseQuery(tagsQueries.getTagKpisOptions());
  if (error || unexpected) return <UnexpectedError />;
  return <TagKpis {...kpis} />;
}
