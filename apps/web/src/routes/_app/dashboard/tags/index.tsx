import { SplitPlaceholder } from "@/components/custom/split-view";
import { createFileRoute } from "@tanstack/react-router";
import { Hash } from "lucide-react";

export const Route = createFileRoute("/_app/dashboard/tags/")({
  component: () => (
    <SplitPlaceholder icon={Hash} title="Select a tag">
      Click a tag on the left to edit its name and color or see linked products.
    </SplitPlaceholder>
  ),
});
