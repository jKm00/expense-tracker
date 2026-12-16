import { SplitPlaceholder } from "@/components/custom/split-view";
import { createFileRoute } from "@tanstack/react-router";
import { ReceiptText } from "lucide-react";

export const Route = createFileRoute("/_app/dashboard/scans/")({
  component: () => (
    <SplitPlaceholder icon={ReceiptText} title="Select a receipt">
      Preview a scan and see its linked transactions.
    </SplitPlaceholder>
  ),
});
