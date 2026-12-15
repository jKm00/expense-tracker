import { FormPage } from "@/components/custom/form";
import { SkeletonForm } from "@/components/custom/skeletons/skeleton-form";
import { NewProductForm } from "@/features/products/components/new-product.form";
import { tagsQueries } from "@/features/tags/tags.queries";
import { createFileRoute } from "@tanstack/react-router";
import { Suspense } from "react";

export const Route = createFileRoute("/_app/dashboard/products/new")({
  loader: ({ context }) => {
    void context.queryClient.prefetchQuery(tagsQueries.getTagsOptions());
  },
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <FormPage title="New product">
      <Suspense fallback={<SkeletonForm fields={[1, 1]} />}>
        <NewProductForm />
      </Suspense>
    </FormPage>
  );
}
