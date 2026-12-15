import { SplitPlaceholder } from "@/components/custom/split-view";
import { createFileRoute } from "@tanstack/react-router";
import { Package } from "lucide-react";

export const Route = createFileRoute("/_app/dashboard/products/")({
  component: () => (
    <SplitPlaceholder icon={Package} title="Select a product">
      Click a product on the left to see purchase stats or edit its name, tags
      and aliases.
    </SplitPlaceholder>
  ),
});
