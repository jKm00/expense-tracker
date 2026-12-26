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
  PageHeaderActions,
  PageHeaderBackButton,
  PageHeaderDescription,
  PageHeaderTitle,
} from "@/components/custom/page-header";
import { SkeletonForm } from "@/components/custom/skeletons/skeleton-form";
import { KpiCard } from "@/features/analytics/components/kpi-card";
import { Button } from "@/components/ui/button";
import { DeleteTagDialog } from "@/features/tags/components/delete-tag.dialog";
import { EditTagForm } from "@/features/tags/components/edit-tag.form";
import { TagAliasManager } from "@/features/tags/components/tag-alias-manager";
import { tagsQueries } from "@/features/tags/tags.queries";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  Calendar,
  ChevronRight,
  Hash,
  Package,
  Palette,
  Trash,
} from "lucide-react";
import { X } from "lucide-react";
import { Suspense } from "react";

export const Route = createFileRoute("/_app/dashboard/tags/$tagId")({
  loader: ({ context, params }) => {
    void context.queryClient.prefetchQuery(
      tagsQueries.getTagOptions(params.tagId),
    );
  },
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <Suspense fallback={<TagDetailsSkeleton />}>
      <TagDetailsContent />
    </Suspense>
  );
}

function TagDetailsSkeleton() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <SkeletonForm fields={6} />
    </div>
  );
}

function TagDetailsContent() {
  const { tagId } = Route.useParams();
  const navigate = useNavigate();

  const {
    data: [expectedError, tag],
    error: unexpectedError,
  } = useSuspenseQuery(tagsQueries.getTagOptions(tagId));

  if (unexpectedError) {
    return <UnexpectedError />;
  }

  if (expectedError) {
    let title: string;
    let message: string;

    const reason = expectedError.reason;
    switch (reason) {
      case "TAG_NOT_FOUND":
        title = "Tag not found";
        message = "Tag not found. Make sure the URL is correct.";
        break;
      case "TAG_UNATHORIZED":
        title = "Unauthorized";
        message = "You do not have permission to view this tag.";
        break;
      case "TAG_DB_ERROR":
        title = "Database error";
        message =
          "Something went wrong trying to fetch the tag from the database. Please try again!";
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
    <div className="@container flex flex-auto flex-col gap-6">
      <PageHeader>
        <PageHeaderBackButton />
        <PageHeaderTitle>
          <span className="stacked:hidden">{tag.name}</span>
          <span className="split:hidden">Tag Details</span>
        </PageHeaderTitle>
        <PageHeaderDescription>
          <span className="split:hidden">View and edit details of the tag</span>
        </PageHeaderDescription>
        <PageHeaderActions>
          <DeleteTagDialog
            tag={tag}
            onDeleted={() =>
              navigate({
                to: "/dashboard/tags",
                search: true,
                resetScroll: false,
                replace: true,
                ignoreBlocker: true,
              })
            }
          >
            <Button variant="destructive">
              <Trash className="size-4" />
              <span className="@max-lg:sr-only">Delete</span>
            </Button>
          </DeleteTagDialog>
          <Button
            asChild
            size="icon"
            variant="ghost"
            className="stacked:hidden"
          >
            <Link
              to="/dashboard/tags"
              resetScroll={false}
              aria-label="Close tag details"
            >
              <X />
            </Link>
          </Button>
        </PageHeaderActions>
      </PageHeader>
      <div className="rounded-xl border bg-card px-4 py-3 @xl:hidden">
        <p className="font-semibold">{tag.name}</p>
        <p className="text-sm text-muted-foreground">
          {tag.products.length}{" "}
          {tag.products.length === 1 ? "product" : "products"} ·{" "}
          {tag.color ?? "No color"} · Updated{" "}
          {tag.updatedAt.toLocaleDateString("en-GB", { dateStyle: "medium" })}
        </p>
      </div>
      <div className="grid min-w-0 items-start gap-6 @min-[900px]:flex-auto @min-[900px]:grid-cols-2">
        <div className="min-w-0 space-y-6">
          <div className="hidden gap-3 @xl:grid @xl:grid-cols-2 @2xl:@max-[900px]:grid-cols-4">
            <KpiCard
              title="Products"
              value={`${tag.products.length}`}
              subtitle="Linked products"
              icon={Package}
            />
            <KpiCard
              title="Color"
              value={tag.color ?? "None"}
              subtitle="Tag accent"
              icon={Palette}
            />
            <KpiCard
              title="Name"
              value={tag.name}
              subtitle="Current label"
              icon={Hash}
            />
            <KpiCard
              title="Updated"
              value={tag.updatedAt.toLocaleString("en-UK", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              })}
              subtitle="Last changed"
              icon={Calendar}
            />
          </div>

          <EditTagForm tag={tag} />
          <TagAliasManager key={tag.id} tag={tag} />
        </div>

        <div className="@max-[900px]:space-y-2 @min-[900px]:flex @min-[900px]:flex-col @min-[900px]:self-stretch @min-[900px]:overflow-hidden @min-[900px]:rounded-xl @min-[900px]:bg-card @min-[900px]:ring-1 @min-[900px]:ring-foreground/10 @min-[900px]:[contain:size]">
          <h2 className="font-medium @max-[900px]:text-[11px] @max-[900px]:uppercase @max-[900px]:tracking-wider @max-[900px]:text-muted-foreground @min-[900px]:border-b @min-[900px]:p-4 @min-[900px]:font-heading @min-[900px]:text-base @min-[900px]:leading-snug">
            Products
            <span className="ml-2 hidden text-sm font-normal text-muted-foreground @min-[900px]:inline">
              {tag.products.length}
            </span>
          </h2>
          <div className="min-h-0 overflow-y-auto [scrollbar-width:thin] @max-[900px]:rounded-xl @min-[900px]:overscroll-contain">
            {tag.products.length === 0 ? (
              <EmptyState icon={Package}>
                <EmptyStateMessage>
                  No products are linked to this tag yet. Link this tag to
                  products to see them listed here.
                </EmptyStateMessage>
                <EmptyStateAction>
                  <Button asChild size="sm" variant="outline">
                    <Link to="/dashboard/products">Browse products</Link>
                  </Button>
                </EmptyStateAction>
              </EmptyState>
            ) : (
              <div className="@max-[900px]:overflow-hidden @max-[900px]:rounded-xl @max-[900px]:border @max-[900px]:bg-card">
                {tag.products.map((product, idx) => (
                  <Link
                    key={product.id}
                    to="/dashboard/products/$id"
                    params={{ id: product.id }}
                    className="block"
                  >
                    <div
                      className={`flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50 ${idx !== tag.products.length - 1 ? "border-b border-border" : ""}`}
                    >
                      <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted">
                        <Package className="size-3.5 text-muted-foreground" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-foreground">
                          {product.name}
                        </p>
                      </div>
                      <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/40" />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
