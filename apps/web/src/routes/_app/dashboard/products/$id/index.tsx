import { Skeleton } from "@/components/ui/skeleton";
import {
  ExpectedError,
  ExpectedErrorMessage,
  ExpectedErrorTitle,
} from "@/components/custom/errors/expected-error";
import { UnexpectedError } from "@/components/custom/errors/unexpected-error";
import {
  PageHeader,
  PageHeaderActions,
  PageHeaderBackButton,
  PageHeaderDescription,
  PageHeaderTitle,
} from "@/components/custom/page-header";
import { SkeletonForm } from "@/components/custom/skeletons/skeleton-form";
import { KpiCard } from "@/features/analytics/components/kpi-card";
import { LinkTagForm } from "@/features/products/components/link-tag.form";
import { DeleteProductDialog } from "@/features/products/components/delete-product.dialog";
import { MergeProductDialog } from "@/features/products/components/merge-product.dialog";
import { DeleteProductPermanentlyDialog } from "@/features/products/components/delete-product-permanently.dialog";
import { RestoreProductButton } from "@/features/products/components/restore-product.button";
import { ProductAliasManager } from "@/features/products/components/product-alias-manager";
import { ProductForm } from "@/features/products/components/product.form";
import { ProductWithTag } from "@/features/products/products.models";
import { productQueries } from "@/features/products/products.queries";
import { tagsQueries } from "@/features/tags/tags.queries";
import { formatAmount } from "@/utils/format";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useBlocker } from "@tanstack/react-router";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Archive, Calendar, Merge, ShoppingCart, Trash, X } from "lucide-react";
import { Suspense, useContext, useState } from "react";
import { SplitWide } from "@/components/custom/split-view";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_app/dashboard/products/$id/")({
  loader: ({ context, params }) => {
    void Promise.all([
      context.queryClient.prefetchQuery(
        productQueries.getProductOptions(params.id),
      ),
      context.queryClient.prefetchQuery(
        productQueries.getProductStatsOptions(params.id),
      ),
      context.queryClient.prefetchQuery(tagsQueries.getTagsOptions()),
    ]);
  },
  component: RouteComponent,
});

function RouteComponent() {
  const wide = useContext(SplitWide);
  return (
    <div
      className={
        wide ? "space-y-6 @container" : "mx-auto max-w-4xl space-y-6 @container"
      }
    >
      {!wide && (
        <PageHeader>
          <PageHeaderBackButton />
          <PageHeaderTitle>Product Details</PageHeaderTitle>
          <PageHeaderDescription>
            View details about this product
          </PageHeaderDescription>
          <PageHeaderActions>
            <Suspense fallback={<Skeleton className="h-8 w-24" />}>
              <ProductHeaderActions />
            </Suspense>
          </PageHeaderActions>
        </PageHeader>
      )}
      {wide && (
        <div className="flex items-center justify-between gap-3">
          <Suspense fallback={<Skeleton className="h-8 flex-1" />}>
            <ProductHeaderActions wide />
          </Suspense>
          <Button asChild variant="ghost" size="icon" className="shrink-0">
            <Link
              to="/dashboard/products"
              search={true}
              resetScroll={false}
              aria-label="Close product details"
            >
              <X />
            </Link>
          </Button>
        </div>
      )}
      <Suspense fallback={<SkeletonForm fields={5} />}>
        <ProductDetails />
      </Suspense>
    </div>
  );
}

function ProductHeaderActions({ wide = false }: { wide?: boolean }) {
  const { id } = Route.useParams();
  const {
    data: [, product],
  } = useSuspenseQuery(productQueries.getProductOptions(id));

  // The details section below already explains why a product couldn't load
  if (!product) return null;

  return (
    <>
      {wide && (
        <h2
          className="mr-auto min-w-0 truncate text-xl font-semibold tracking-tight"
          title={product.name}
        >
          {product.name}
        </h2>
      )}
      <MergeProductDialog product={product}>
        <Merge className="size-4" />
        <span className="@max-lg:sr-only">Merge</span>
      </MergeProductDialog>
      {product.deletedAt ? <RestoreProductButton product={product} /> : null}
      {product.deletedAt ? (
        <DeleteProductPermanentlyDialog product={product}>
          <Trash className="size-4" />
          <span className="@max-lg:sr-only">Delete permanently</span>
        </DeleteProductPermanentlyDialog>
      ) : (
        <DeleteProductDialog productId={product.id}>
          <Trash className="size-4" />
          <span className="@max-lg:sr-only">Delete</span>
        </DeleteProductDialog>
      )}
    </>
  );
}

function ProductDetails() {
  const [nameDirty, setNameDirty] = useState(false);
  const [aliasDirty, setAliasDirty] = useState(false);
  useBlocker({
    disabled: !nameDirty && !aliasDirty,
    shouldBlockFn: ({ current, next }) =>
      current.pathname !== next.pathname &&
      !window.confirm("Discard unsaved product changes?"),
  });
  const { id } = Route.useParams();
  const {
    data: [expectedProductError, product],
    error: unexpectedProductError,
  } = useSuspenseQuery(productQueries.getProductOptions(id));

  const {
    data: [expectedStatsError, stats],
    error: unexpectedStatsError,
  } = useSuspenseQuery(productQueries.getProductStatsOptions(id));

  if (unexpectedProductError || unexpectedStatsError) {
    return <UnexpectedError />;
  }

  if (expectedProductError || expectedStatsError) {
    const error = expectedProductError ?? expectedStatsError;
    if (!error) {
      return <UnexpectedError />;
    }

    let title: string;
    let message: string;

    const reason = error.reason;
    switch (reason) {
      case "PRODUCT_NOT_FOUND":
        title = "Product not found";
        message =
          "Product not found. Make sure the URL is correct with the correct product ID";
        break;
      case "PRODUCT_UNAUTHORIZED":
        title = "Unauthorized";
        message = "You do not have permission to view this product!";
        break;
      case "PRODUCT_DB_ERROR":
        title = "Database error";
        message =
          "Something went wrong trying to fetch the product from the database. Please try again!";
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

  const netValue = Number(stats.totalIncome) - Number(stats.totalSpent);
  const isNetPositive = netValue > 0;

  return (
    <div className="space-y-6 @container">
      {product.deletedAt ? (
        <Alert>
          <Archive />
          <AlertTitle>This product is archived</AlertTitle>
          <AlertDescription>
            It no longer shows in your product list, but its past purchases
            still use it. Restore it to use it again, or merge it into another
            product to move its purchases there, after which it can be deleted
            permanently.
          </AlertDescription>
        </Alert>
      ) : null}
      <div className="grid gap-3 @xl:grid-cols-3">
        <KpiCard
          title="Purchases"
          value={`${stats.purchaseCount}`}
          subtitle="Transactions containing this product"
          icon={ShoppingCart}
        />
        <KpiCard
          title={isNetPositive ? "Income" : "Spent"}
          value={formatAmount(Math.abs(netValue))}
          subtitle="Net product value"
          icon={ShoppingCart}
          color={isNetPositive ? "income" : "expense"}
        />
        <KpiCard
          title="Last purchased"
          value={
            stats.lastPurchasedAt
              ? new Date(stats.lastPurchasedAt).toLocaleString("en-UK", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                })
              : "Never"
          }
          subtitle="Most recent transaction"
          icon={Calendar}
        />
      </div>

      <div className="grid items-start gap-6 @min-[900px]:grid-cols-2">
        <div className="min-w-0 space-y-6">
          <ProductForm product={product} onDirtyChange={setNameDirty} />
          <ProductAliasManager
            product={product}
            onDirtyChange={setAliasDirty}
          />
        </div>
        <Suspense fallback={<Skeleton className="h-32 w-full rounded-xl" />}>
          <LinkTagContent product={product} />
        </Suspense>
      </div>
    </div>
  );
}

function LinkTagContent({ product }: { product: ProductWithTag }) {
  const {
    data: [expectedError, tags],
    error: unexpectedError,
  } = useSuspenseQuery(tagsQueries.getTagsOptions());

  if (unexpectedError) {
    return <UnexpectedError />;
  }

  if (expectedError) {
    let title: string;
    let message: string;

    const reason = expectedError.reason;
    switch (reason) {
      case "UNEXPECTED_DB_ERROR":
        title = "Database error";
        message =
          "Something went wrong trying to fetch tags from the database. Please try again!";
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

  return <LinkTagForm product={product} tags={tags} />;
}
