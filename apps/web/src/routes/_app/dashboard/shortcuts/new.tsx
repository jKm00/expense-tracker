import { FormPage } from "@/components/custom/form";
import { SkeletonForm } from "@/components/custom/skeletons/skeleton-form";
import { productQueries } from "@/features/products/products.queries";
import { ShortcutForm } from "@/features/shortcuts/components/shortcut.form";
import { createFileRoute } from "@tanstack/react-router";
import { Suspense } from "react";

export const Route = createFileRoute("/_app/dashboard/shortcuts/new")({
  loader: ({ context }) => {
    void context.queryClient.prefetchQuery(productQueries.getProductsOptions());
  },
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <FormPage title="New shortcut" fill>
      <Suspense fallback={<SkeletonForm fields={[4, 4]} />}>
        <ShortcutForm />
      </Suspense>
    </FormPage>
  );
}
