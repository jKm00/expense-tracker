import { receiptScanningController } from "@/features/receipt-scanning/receipt-scanning.controller";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

export const Route = createFileRoute("/api/scans/$scanId/file")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const scanId = z.string().uuid().safeParse(params.scanId);
        if (!scanId.success)
          return new Response("Invalid receipt.", { status: 400 });
        const [error, file] = await receiptScanningController.getScanFile({
          data: { scanId: scanId.data },
        });
        if (error)
          return new Response("Could not open the receipt. Please try again.", {
            status: 502,
          });
        return new Response(null, {
          status: 302,
          headers: { Location: file.url, "Cache-Control": "private, no-store" },
        });
      },
    },
  },
});
