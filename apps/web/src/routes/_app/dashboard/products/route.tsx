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
import { KpiCard, KpiSummary } from "@/features/analytics/components/kpi-card";
import { SkeletonList } from "@/components/custom/skeletons/skeleton-list";

import { Button } from "@/components/ui/button";
import {
  ProductList,
  ProductListEmpty,
} from "@/features/products/components/product-list";
import { productQueries } from "@/features/products/products.queries";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useInfiniteQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useMatch } from "@tanstack/react-router";
import {
  Archive,
  LoaderCircle,
  Package,
  PackageX,
  Plus,
  Tag,
} from "lucide-react";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import type { ProductKpis } from "@/features/products/products.models";
import z from "zod";
import { zodValidator } from "@tanstack/zod-adapter";

const productTabs = ["tagged", "untagged", "archived"] as const;
type ProductTab = (typeof productTabs)[number];

const productsSearchSchema = z.object({
  // The active tab, so going back from a product returns to it. Defaults to tagged.
  tab: z.enum(productTabs).optional(),
});

export const Route = createFileRoute("/_app/dashboard/products")({
  validateSearch: zodValidator(productsSearchSchema),
  loaderDeps: ({ search: { tab } }) => ({ tab }),
  loader: ({ context, deps, location }) => {
    if (location.pathname.endsWith("/new")) return;
    void Promise.all([
      context.queryClient.prefetchQuery(productQueries.getProductKpisOptions()),
      context.queryClient.prefetchInfiniteQuery(
        productQueries.getProductListOptions({ group: deps.tab ?? "tagged" }),
      ),
    ]);
  },
  component: RouteComponent,
});

function RouteComponent() {
  const detail = useMatch({
    from: "/_app/dashboard/products/$id/",
    shouldThrow: false,
  });
  const creating = useMatch({
    from: "/_app/dashboard/products/new",
    shouldThrow: false,
  });
  const [search, setSearch] = useState("");
  return (
    <SplitView
      to="/dashboard/products"
      selectedId={detail?.params.id}
      creating={!!creating}
      header={<CatalogHeader />}
      overviewLabel="Catalog overview"
      overview={<OverviewStats setSearch={setSearch} />}
    >
      <Suspense fallback={<SkeletonList rows={6} />}>
        <ProductsContent search={search} setSearch={setSearch} />
      </Suspense>
    </SplitView>
  );
}

function CatalogHeader() {
  return (
    <PageHeader>
      <PageHeaderTitle>Products</PageHeaderTitle>
      <PageHeaderDescription>Manage your product catalog</PageHeaderDescription>
      <PageHeaderActions>
        <Button asChild size="sm" variant="outline">
          <Link to="/dashboard/products/new">
            <Plus className="size-4" />
            <span className="max-md:sr-only">New product</span>
          </Link>
        </Button>
      </PageHeaderActions>
    </PageHeader>
  );
}

function useProductTabList(group: ProductTab, search: string) {
  const query = useInfiniteQuery(
    productQueries.getProductListOptions({
      group,
      search: search || undefined,
    }),
  );

  const [expectedError, pages] = useMemo(() => {
    if (!query.data) {
      return [null, null] as const;
    }

    const firstExpectedError = query.data.pages
      .map(([pageError]) => pageError)
      .find(Boolean);

    if (firstExpectedError) {
      return [firstExpectedError, null] as const;
    }

    return [
      null,
      query.data.pages
        .map(([, page]) => page)
        .filter(
          (page): page is NonNullable<(typeof query.data.pages)[number][1]> =>
            page !== null,
        ),
    ] as const;
  }, [query.data]);

  const products = useMemo(
    () => pages?.flatMap((page) => page.products) ?? [],
    [pages],
  );

  return { ...query, expectedError, products };
}

const TAB_LABELS: Record<ProductTab, string> = {
  tagged: "Tagged",
  untagged: "Untagged",
  archived: "Archived",
};

function ProductsContent({
  search,
  setSearch,
}: {
  search: string;
  setSearch: (value: string) => void;
}) {
  const { tab: activeTab = "tagged" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const setActiveTab = (tab: ProductTab) =>
    void navigate({
      to: "/dashboard/products",
      search: (prev) => ({ ...prev, tab: tab === "tagged" ? undefined : tab }),
      replace: true,
      resetScroll: false,
    });
  const debouncedSearch = useDebouncedValue(search, 300);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const {
    data: [expectedError, kpis],
    error: unexpectedError,
  } = useSuspenseQuery(productQueries.getProductKpisOptions());
  const active = useProductTabList(activeTab, debouncedSearch);
  const activeProducts = active.products;
  const activeHasNextPage = active.hasNextPage;
  const activeIsFetchingNextPage = active.isFetchingNextPage;
  const activeIsPending = active.isPending;
  const activeExpectedError = active.expectedError;
  const activeFetchNextPage = active.fetchNextPage;

  useEffect(() => {
    const target = loadMoreRef.current;
    if (
      !target ||
      !activeHasNextPage ||
      activeIsFetchingNextPage ||
      activeExpectedError
    ) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries;
        if (entry?.isIntersecting) {
          activeFetchNextPage();
        }
      },
      { rootMargin: "200px" },
    );

    observer.observe(target);

    return () => observer.disconnect();
  }, [
    activeExpectedError,
    activeFetchNextPage,
    activeHasNextPage,
    activeIsFetchingNextPage,
    activeProducts.length,
    activeTab,
    debouncedSearch,
  ]);

  if (unexpectedError || active.error) {
    return <UnexpectedError />;
  }

  if (expectedError || activeExpectedError) {
    let title: string;
    let message: string;

    const reason = (expectedError || activeExpectedError)!.reason;
    switch (reason) {
      case "UNEXPECTED_DB_ERROR":
        title = "Database error";
        message =
          "Something went wrong trying to fetch your products from the database. Please try again!";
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
    <div className="stacked:order-2 stacked:space-y-6 split:flex split:h-full split:flex-col split:gap-4">
      <Input
        aria-label="Search products"
        placeholder="Search products..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <div className="inline-flex shrink-0 self-start rounded-xl border border-border bg-muted/40 p-1">
        {productTabs.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            aria-pressed={activeTab === tab}
            className={`rounded-lg px-3 py-1.5 text-sm transition-colors ${
              activeTab === tab
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {TAB_LABELS[tab]} ({kpis[tab]})
          </button>
        ))}
      </div>
      {activeTab === "archived" ? (
        <p className="text-sm text-muted-foreground">
          Archived products are hidden from your lists but kept so past
          purchases still show them. Open one and merge it into another product
          to move its history there.
        </p>
      ) : null}
      <div
        key={`${activeTab}:${debouncedSearch}`}
        className={
          activeProducts.length ? "split:list-panel" : "split:overflow-y-auto"
        }
      >
        {activeIsPending ? (
          <SkeletonList rows={6} />
        ) : activeProducts.length === 0 ? (
          <EmptyState
            icon={
              activeTab === "untagged"
                ? PackageX
                : activeTab === "archived"
                  ? Archive
                  : Tag
            }
          >
            {debouncedSearch ? (
              <>
                <EmptyStateMessage>
                  {`No ${TAB_LABELS[activeTab].toLowerCase()} products match your search`}
                </EmptyStateMessage>
                <EmptyStateAction>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setSearch("")}
                  >
                    Clear search
                  </Button>
                </EmptyStateAction>
              </>
            ) : activeTab === "archived" ? (
              <EmptyStateMessage>
                No archived products. Products you delete show up here.
              </EmptyStateMessage>
            ) : kpis.total === 0 ? (
              <>
                <EmptyStateMessage>
                  You have not added any products yet. Create your first one to
                  get started.
                </EmptyStateMessage>
                <EmptyStateAction>
                  <Button asChild size="sm" variant="outline">
                    <Link to="/dashboard/products/new">
                      <Plus className="size-4" />
                      Create first product
                    </Link>
                  </Button>
                </EmptyStateAction>
              </>
            ) : activeTab === "tagged" ? (
              <>
                <EmptyStateMessage>
                  Tag products to see them show up in your tagged list.
                </EmptyStateMessage>
                <EmptyStateAction>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setActiveTab("untagged")}
                  >
                    View untagged products
                  </Button>
                </EmptyStateAction>
              </>
            ) : (
              <>
                <EmptyStateMessage>
                  You have tagged all your products. Nothing to do here right
                  now.
                </EmptyStateMessage>
                <EmptyStateAction>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setActiveTab("tagged")}
                  >
                    View tagged products
                  </Button>
                </EmptyStateAction>
              </>
            )}
          </EmptyState>
        ) : (
          <ProductList products={activeProducts}>
            <ProductListEmpty>
              {`No ${TAB_LABELS[activeTab].toLowerCase()} products found`}
            </ProductListEmpty>
          </ProductList>
        )}
        <div
          ref={loadMoreRef}
          className={
            !activeHasNextPage
              ? "split:hidden flex min-h-10 items-center justify-center"
              : "flex min-h-10 items-center justify-center"
          }
        >
          {activeIsPending ? null : activeIsFetchingNextPage ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <LoaderCircle className="size-4 animate-spin" />
              Loading more products...
            </div>
          ) : activeProducts.length > 0 && !activeHasNextPage ? (
            <p className="text-sm text-muted-foreground">
              You have reached the end of the product list.
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function OverviewStats({ setSearch }: { setSearch: (value: string) => void }) {
  const {
    data: [error, kpis],
    error: unexpectedError,
  } = useSuspenseQuery(productQueries.getProductKpisOptions());

  if (error || unexpectedError) return <UnexpectedError />;
  return (
    <>
      <CatalogStats kpis={kpis} />
      {kpis.untagged > 0 && (
        <div className="stacked:hidden flex items-center gap-3 rounded-xl border bg-card p-4">
          <PackageX className="size-5 text-primary" aria-hidden />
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
    </>
  );
}

function CatalogStats({ kpis }: { kpis: ProductKpis }) {
  return (
    <>
      <KpiSummary headline={`${kpis.total} ${kpis.total === 1 ? "product" : "products"}`}>
        {kpis.tagged} tagged · {kpis.untagged} untagged
      </KpiSummary>
      <div className="hidden gap-3 @xl:grid @xl:grid-cols-3">
        <KpiCard
          title="Total"
          value={`${kpis.total}`}
          subtitle="All products"
          icon={Package}
        />
        <KpiCard
          title="Tagged"
          value={`${kpis.tagged}`}
          subtitle="With categories"
          icon={Tag}
        />
        <KpiCard
          title="Untagged"
          value={`${kpis.untagged}`}
          subtitle="Needs categorizing"
          icon={PackageX}
        />
      </div>
    </>
  );
}
