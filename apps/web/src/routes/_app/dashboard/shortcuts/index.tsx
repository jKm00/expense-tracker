import { SplitPlaceholder } from "@/components/custom/split-view";
import { createFileRoute } from "@tanstack/react-router";
import { Zap } from "lucide-react";

export const Route = createFileRoute("/_app/dashboard/shortcuts/")({
  component: () => (
    <SplitPlaceholder title="Select a shortcut" icon={Zap}>
      Select a shortcut to edit it here. Choose Run to log a transaction using
      its saved settings.
    </SplitPlaceholder>
  ),
});
