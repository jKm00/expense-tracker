import { SplitPlaceholder, SplitWide } from "@/components/custom/split-view";
import { SkeletonList } from "@/components/custom/skeletons/skeleton-list";
import { UnexpectedError } from "@/components/custom/errors/unexpected-error";
import { Button } from "@/components/ui/button";
import { StoreAliases } from "@/features/stores/components/store-list";
import { storeQueries } from "@/features/stores/stores.queries";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Store, X } from "lucide-react";
import { useContext, Suspense } from "react";

export const Route = createFileRoute("/_app/dashboard/stores/")({
  component: StorePanel,
});
function StorePanel() {
  const wide = useContext(SplitWide);
  const { store } = Route.useSearch();
  if (!wide) return null;
  if (!store)
    return (
      <SplitPlaceholder icon={Store} title="Select a store">
        Click a store to view its aliases. Use the checkboxes to select stores
        to merge.
      </SplitPlaceholder>
    );
  return (
    <Suspense fallback={<SkeletonList rows={3} />}>
      <StoreDetails name={store} />
    </Suspense>
  );
}
function StoreDetails({ name }: { name: string }) {
  const {
    data: [error, stores],
    error: unexpected,
  } = useSuspenseQuery(storeQueries.getStoresOptions());
  if (error || unexpected) return <UnexpectedError />;
  const store = stores.find((item) => item.name === name);
  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="break-words text-xl font-semibold">
            {store?.name ?? "Store no longer listed"}
          </h2>
          {store && (
            <p className="mt-1 text-sm text-muted-foreground">
              {store.visitCount}{" "}
              {store.visitCount === 1 ? "transaction" : "transactions"}
              {store.lastVisitedAt &&
                ` · Last visit ${new Date(store.lastVisitedAt).toLocaleDateString("en-GB", { dateStyle: "medium" })}`}
            </p>
          )}
        </div>
        <Button asChild size="icon" variant="ghost">
          <Link
            to="/dashboard/stores"
            resetScroll={false}
            aria-label="Close store details"
          >
            <X />
          </Link>
        </Button>
      </div>
      {store && (
        <section className="space-y-3 rounded-xl border bg-card p-4">
          <h3 className="font-medium">Aliases</h3>
          {store.aliases.length ? (
            <StoreAliases store={store} />
          ) : (
            <p className="text-sm text-muted-foreground">
              No aliases yet. Check this store and another spelling in the list,
              then choose Merge.
            </p>
          )}
        </section>
      )}
    </div>
  );
}
