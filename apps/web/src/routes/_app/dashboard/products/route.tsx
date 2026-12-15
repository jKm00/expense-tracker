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
import { KpiCard } from "@/features/analytics/components/kpi-card";
import { SkeletonList } from "@/components/custom/skeletons/skeleton-list";
import { SkeletonCard } from "@/components/custom/skeletons/skeleton-card";
import { Button } from "@/components/ui/button";
import {
  ProductList,
  ProductListEmpty,
} from "@/features/products/components/product-list";
import { productQueries } from "@/features/products/products.queries";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useInfiniteQuery, useSuspenseQuery } from "@tanstack/react-query";
import {
  createFileRoute,
  Link,
  Outlet,
  useMatch,
} from "@tanstack/react-router";
import {
  Archive,
  LoaderCircle,
  Package,
  PackageX,
  Plus,
  Tag,
} from "lucide-react";
import {
  createContext,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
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
  const container = useRef<HTMLDivElement>(null);
  const [search, setSearch] = useState("");
  const [wide, setWide] = useState(false);
  const navigate = Route.useNavigate();

  useEffect(() => {
    const node = container.current!;
    const observer = new ResizeObserver(([entry]) =>
      setWide(entry.contentRect.width >= 1100),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!wide || !detail) return;
    function onKeyDown(event: KeyboardEvent) {
      if (
        event.key !== "Escape" ||
        event.defaultPrevented ||
        document.querySelector('[role="dialog"], [role="alertdialog"]') ||
        (event.target instanceof HTMLElement &&
          event.target.closest("input, textarea, [contenteditable]"))
      )
        return;
      void navigate({
        to: "/dashboard/products",
        search: true,
        resetScroll: false,
      });
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [wide, detail, navigate]);

  const showCatalog = !creating && (wide || !detail);
  return (
    <div ref={container} className="mx-auto max-w-[1840px]">
      <div
        className={
          wide && !creating
            ? "flex min-h-[calc(100dvh-4rem)] flex-col gap-6"
            : "mx-auto max-w-4xl space-y-6"
        }
      >
        {showCatalog && <CatalogHeader />}
        <div
          className={
            wide && !creating
              ? "grid flex-1 grid-cols-[minmax(420px,36%)_minmax(0,1fr)] gap-8"
              : undefined
          }
        >
          {showCatalog && (
            <div
              className={
                wide ? "sticky top-4 h-0 min-w-0 self-start" : undefined
              }
            >
              <Suspense fallback={<ProductsContentSkeleton wide={wide} />}>
                <ProductsContent
                  wide={wide}
                  search={search}
                  setSearch={setSearch}
                />
              </Suspense>
            </div>
          )}
          <div
            className={
              wide && !creating ? "flex min-w-0 flex-col gap-8 px-1" : undefined
            }
          >
            {wide && !creating && (
              <section
                aria-label="Catalog overview"
                className="@container shrink-0 space-y-4 border-b pb-8"
              >
                <Suspense
                  fallback={
                    <div className="grid grid-cols-3 gap-3">
                      <SkeletonCard />
                      <SkeletonCard />
                      <SkeletonCard />
                    </div>
                  }
                >
                  <OverviewStats setSearch={setSearch} />
                </Suspense>
              </section>
            )}
            <div
              key={detail?.params.id ?? "overview"}
              className={
                wide && !creating
                  ? "flex min-h-64 flex-auto flex-col"
                  : undefined
              }
            >
              <CatalogWide.Provider value={wide}>
                <Outlet />
              </CatalogWide.Provider>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export const CatalogWide = createContext(false);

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

function ProductsContentSkeleton({ wide }: { wide: boolean }) {
  return (
    <div className="space-y-6">
      {!wide && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      )}
      <SkeletonList rows={6} />
    </div>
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
  wide,
  search,
  setSearch,
}: {
  wide: boolean;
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
  const sidebar = useRef<HTMLDivElement>(null);

  // Fill the space below the header until the list sticks to the viewport.
  useEffect(() => {
    const node = sidebar.current;
    if (!wide || !node) return;
    function fitSidebar() {
      if (!node) return;
      node.style.setProperty(
        "--sidebar-top",
        `${node.getBoundingClientRect().top}px`,
      );
    }
    fitSidebar();
    window.addEventListener("scroll", fitSidebar, { passive: true });
    window.addEventListener("resize", fitSidebar);
    return () => {
      window.removeEventListener("scroll", fitSidebar);
      window.removeEventListener("resize", fitSidebar);
    };
  }, [wide]);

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
    <div
      ref={sidebar}
      className={
        wide
          ? "flex h-[calc(100dvh-var(--sidebar-top,8rem)-2rem)] flex-col gap-4"
          : "space-y-6 @container"
      }
    >
      {!wide && <CatalogStats kpis={kpis} />}
      <Input
        aria-label="Search products"
        placeholder={wide ? "Search products..." : "Search..."}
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
          wide
            ? `min-h-0 flex-1 overflow-y-auto overscroll-contain ${activeProducts.length ? "rounded-xl border bg-card [scrollbar-width:thin]" : ""}`
            : undefined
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
          <ProductList products={activeProducts} wide={wide}>
            <ProductListEmpty>
              {`No ${TAB_LABELS[activeTab].toLowerCase()} products found`}
            </ProductListEmpty>
          </ProductList>
        )}
        <div
          ref={loadMoreRef}
          className={
            wide && !activeHasNextPage
              ? "hidden"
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
        <div className="flex items-center gap-3 rounded-xl border bg-card p-4">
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
    <div className="grid gap-3 @lg:grid-cols-2 @xl:grid-cols-3">
      <div className="@lg:col-span-2 @xl:col-span-1">
        <KpiCard
          title="Total"
          value={`${kpis.total}`}
          subtitle="All products"
          icon={Package}
        />
      </div>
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
  );
}
