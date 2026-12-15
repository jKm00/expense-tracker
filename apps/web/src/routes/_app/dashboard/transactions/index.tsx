import { SplitPlaceholder } from "@/components/custom/split-view";
import { createFileRoute } from "@tanstack/react-router";
import { Receipt } from "lucide-react";

export const Route = createFileRoute("/_app/dashboard/transactions/")({
  component: () => (
    <SplitPlaceholder icon={Receipt} title="Select a transaction">
      Click a transaction on the left to review its items or edit the
      transaction details.
    </SplitPlaceholder>
  ),
});
