import { SkeletonList } from "@/components/custom/skeletons/skeleton-list";
import { UnexpectedError } from "@/components/custom/errors/unexpected-error";
import { Button } from "@/components/ui/button";
import {
  ProductList,
  ProductListEmpty,
} from "@/features/products/components/product-list";
import { productQueries } from "@/features/products/products.queries";
import { useInfiniteQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, PackageX } from "lucide-react";
import { Suspense, useContext } from "react";
import { CatalogSearch, CatalogStats, CatalogWide } from "./route";

export const Route = createFileRoute("/_app/dashboard/products/")({
  component: Overview,
});

function Overview() {
  const wide = useContext(CatalogWide);
  if (!wide) return null;
  return (
    <Suspense fallback={<SkeletonList />}>
      <CatalogOverview />
    </Suspense>
  );
}

function CatalogOverview() {
  const setSearch = useContext(CatalogSearch);
  const {
    data: [error, kpis],
  } = useSuspenseQuery(productQueries.getProductKpisOptions());
  const recent = useInfiniteQuery(productQueries.getProductListOptions());
  const [recentError, page] = recent.data?.pages[0] ?? [];
  if (error) return <UnexpectedError />;

  return (
    <section className="@container space-y-6" aria-label="Product overview">
      <div className="space-y-2">
        <h2 className="text-xl font-semibold tracking-tight">
          Product overview
        </h2>
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <ArrowLeft className="size-4 text-primary" aria-hidden />
          Select a product in the list to view and edit its details here.
        </p>
      </div>
      <CatalogStats kpis={kpis} />
      {kpis.untagged > 0 && (
        <div className="flex items-center gap-3 rounded-xl border bg-card p-4">
          <PackageX className="size-5 text-primary" />
          <p className="flex-1 text-sm font-medium">
            {kpis.untagged}{" "}
            {kpis.untagged === 1 ? "product needs" : "products need"} tags
          </p>
          <Button asChild variant="outline" size="sm">
            <Link
              to="/dashboard/products"
              search={{ tab: "untagged" }}
              onClick={() => setSearch("")}
              resetScroll={false}
            >
              View untagged
            </Link>
          </Button>
        </div>
      )}
      <div className="space-y-3">
        <h3 className="font-semibold">Recently added</h3>
        {recent.isError || recentError ? (
          <UnexpectedError />
        ) : !page ? (
          <SkeletonList />
        ) : (
          <ProductList products={page.products.slice(0, 5)} wide>
            <ProductListEmpty>No products yet.</ProductListEmpty>
          </ProductList>
        )}
      </div>
    </section>
  );
}
