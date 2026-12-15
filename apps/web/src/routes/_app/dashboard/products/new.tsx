import { FormPage } from "@/components/custom/form";
import { Card } from "@/components/ui/card";
import { SkeletonForm, SkeletonSection } from "@/components/custom/skeletons/skeleton-form";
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
      <Suspense
        fallback={
          <div className="space-y-5">
            <SkeletonForm fields={1} />
            <Card><SkeletonSection fields={1} /></Card>
          </div>
        }
      >
        <NewProductForm />
      </Suspense>
    </FormPage>
  );
}
