import { FormPage } from "@/components/custom/form";
import { SkeletonForm } from "@/components/custom/skeletons/skeleton-form";
import { NewRecurringForm } from "@/features/recurring/components/new-recurring.form";
import { productQueries } from "@/features/products/products.queries";
import { createFileRoute } from "@tanstack/react-router";
import { Suspense } from "react";

export const Route = createFileRoute("/_app/dashboard/recurring/new")({
  loader: ({ context }) => {
    void context.queryClient.prefetchQuery(productQueries.getProductsOptions());
  },
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <FormPage title="New recurring transaction">
      <Suspense fallback={<SkeletonForm fields={[3, 4]} />}>
        <NewRecurringForm />
      </Suspense>
    </FormPage>
  );
}
