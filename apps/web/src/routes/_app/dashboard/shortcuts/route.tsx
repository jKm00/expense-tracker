import { SplitView } from "@/components/custom/split-view";
import { KpiCard } from "@/features/analytics/components/kpi-card";
import { shortcutNeedsInput } from "@/features/shortcuts/shortcuts.utils";
import { Input } from "@/components/ui/input";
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
  PageHeaderDescription,
  PageHeaderTitle,
} from "@/components/custom/page-header";
import { SkeletonList } from "@/components/custom/skeletons/skeleton-list";
import { Button } from "@/components/ui/button";
import { ReorderShortcutsDialog } from "@/features/shortcuts/components/reorder-shortcuts.dialog";
import { ShortcutList } from "@/features/shortcuts/components/shortcut-list";
import { shortcutQueries } from "@/features/shortcuts/shortcuts.queries";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useMatch } from "@tanstack/react-router";
import { Plus, Zap, MousePointerClick, ListFilter } from "lucide-react";
import { Suspense, useState } from "react";

export const Route = createFileRoute("/_app/dashboard/shortcuts")({
  loader: ({ context }) => {
    void context.queryClient.prefetchQuery(
      shortcutQueries.getShortcutsOptions(),
    );
  },
  component: RouteComponent,
});

function RouteComponent() {
  const detail = useMatch({
    from: "/_app/dashboard/shortcuts/$id/edit",
    shouldThrow: false,
  });
  const creating = useMatch({
    from: "/_app/dashboard/shortcuts/new",
    shouldThrow: false,
  });
  return (
    <SplitView
      to="/dashboard/shortcuts"
      selectedId={detail?.params.id}
      creating={!!creating}
      overviewLabel="Shortcut overview"
      overview={<ShortcutOverview />}
      header={
        <PageHeader>
          <PageHeaderTitle>Shortcuts</PageHeaderTitle>
          <PageHeaderDescription>
            Quickly log transactions you make often
          </PageHeaderDescription>
          <PageHeaderActions>
            <Suspense
              fallback={
                <div className="h-8 w-20 animate-pulse rounded-md bg-muted" />
              }
            >
              <ReorderAction />
            </Suspense>
            <Button asChild size="sm" variant="outline">
              <Link to="/dashboard/shortcuts/new">
                <Plus className="size-4" />
                <span className="max-md:sr-only">New shortcut</span>
              </Link>
            </Button>
          </PageHeaderActions>
        </PageHeader>
      }
    >
      {(wide) => (
        <Suspense fallback={<SkeletonList rows={4} />}>
          <ShortcutsContent wide={wide} />
        </Suspense>
      )}
    </SplitView>
  );
}

function ShortcutOverview() {
  const {
    data: [error, items],
    error: unexpected,
  } = useSuspenseQuery(shortcutQueries.getShortcutsOptions());
  if (error || unexpected) return <UnexpectedError />;
  const available = items.filter((item) => item.products.length > 0);
  const prompts = available.filter(shortcutNeedsInput).length;
  return (
    <div className="grid grid-cols-3 gap-3">
      <KpiCard
        icon={Zap}
        title="Shortcuts"
        value={String(items.length)}
        subtitle="All shortcuts"
      />
      <KpiCard
        icon={MousePointerClick}
        title="One click"
        value={String(available.length - prompts)}
        subtitle="Logs immediately"
      />
      <KpiCard
        icon={ListFilter}
        title="Needs input"
        value={String(prompts)}
        subtitle="Pick a product or price"
      />
    </div>
  );
}
function ShortcutsContent({ wide }: { wide: boolean }) {
  const [search, setSearch] = useState("");
  const {
    data: [expectedError, items],
    error: unexpectedError,
  } = useSuspenseQuery(shortcutQueries.getShortcutsOptions());

  if (unexpectedError) {
    return <UnexpectedError />;
  }

  if (expectedError) {
    return (
      <ExpectedError>
        <ExpectedErrorTitle>Database error</ExpectedErrorTitle>
        <ExpectedErrorMessage>
          Something went wrong trying to fetch your shortcuts. Please try again!
        </ExpectedErrorMessage>
      </ExpectedError>
    );
  }

  if (items.length === 0) {
    return (
      <EmptyState icon={Zap}>
        <EmptyStateMessage>
          You do not have any shortcuts yet. Create one for a transaction you
          log often.
        </EmptyStateMessage>
        <EmptyStateAction>
          <Button asChild size="sm" variant="outline">
            <Link to="/dashboard/shortcuts/new">
              <Plus className="size-4" />
              Create shortcut
            </Link>
          </Button>
        </EmptyStateAction>
      </EmptyState>
    );
  }

  if (!wide) return <ShortcutList items={items} />;
  const term = search.trim().toLowerCase();
  const filtered = items.filter((item) =>
    [
      item.name,
      item.store,
      ...item.products.map((product) => product.name),
    ].some((value) => value?.toLowerCase().includes(term)),
  );
  return (
    <div className="flex h-full flex-col gap-4">
      <Input
        aria-label="Search shortcuts"
        placeholder="Search shortcuts..."
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {filtered.length ? (
        <ShortcutList wide items={filtered} />
      ) : (
        <EmptyState icon={Zap}>
          <EmptyStateMessage>No shortcuts match your search.</EmptyStateMessage>
          <EmptyStateAction>
            <Button variant="outline" size="sm" onClick={() => setSearch("")}>
              Clear search
            </Button>
          </EmptyStateAction>
        </EmptyState>
      )}
    </div>
  );
}

function ReorderAction() {
  const {
    data: [, items],
  } = useSuspenseQuery(shortcutQueries.getShortcutsOptions());
  return <ReorderShortcutsDialog items={items ?? []} />;
}
