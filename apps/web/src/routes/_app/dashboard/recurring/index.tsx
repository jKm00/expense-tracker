import { SplitPlaceholder } from "@/components/custom/split-view";
import { createFileRoute } from "@tanstack/react-router";
import { Repeat } from "lucide-react";

export const Route = createFileRoute("/_app/dashboard/recurring/")({
  component: () => (
    <SplitPlaceholder icon={Repeat} title="Select a recurring entry">
      Click an entry on the left to review its schedule, change the amount or
      pause it.
    </SplitPlaceholder>
  ),
});
