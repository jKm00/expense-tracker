import { describe, expect, it, vi } from "vitest";
import { shouldPollScan } from "./receipt-scanning.queries";

vi.mock("./receipt-scanning.controller", () => ({
  receiptScanningController: {},
}));

describe("scan history polling", () => {
  it.each(["upload_pending", "processing"])(
    "polls recent %s scans without a selection, not abandoned uploads",
    (status) => {
      expect(
        shouldPollScan({ status, updatedAt: new Date().toISOString() }),
      ).toBe(true);
      expect(
        shouldPollScan({
          status,
          updatedAt: new Date(Date.now() - 16 * 60_000).toISOString(),
        }),
      ).toBe(false);
    },
  );

  it.each(["completed", "failed"])("stops on %s", (status) => {
    expect(
      shouldPollScan({ status, updatedAt: new Date().toISOString() }),
    ).toBe(false);
  });
});
