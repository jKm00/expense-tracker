// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { LinkedTransactions, ReceiptPreview } from "./scan-details";

const query = vi.hoisted(() => vi.fn());
vi.mock("@tanstack/react-query", async (original) => ({ ...await original<typeof import("@tanstack/react-query")>(), useSuspenseQuery: query }));
vi.mock("@tanstack/react-router", async (original) => ({
  ...await original<typeof import("@tanstack/react-router")>(),
  Link: ({ params, children }: { params: { id: string }; children: React.ReactNode }) => (
    <a href={`/dashboard/transactions/${params.id}`}>{children}</a>
  ),
}));
vi.mock("@/features/transactions/transactions.queries", () => ({
  transactionQueries: { getByReceiptOptions: vi.fn() },
}));
vi.mock("../receipt-scanning.queries", () => ({
  receiptScanningQueries: { fileOptions: vi.fn() },
}));

afterEach(cleanup);

it("links every transaction even when the store and amount match", () => {
  const rows = ["one", "two"].map((id) => ({ id, store: "Shop", totalPrice: "-20", date: "2026-12-01T10:00:00" }));
  query.mockReturnValue({ data: [null, rows] });
  render(<LinkedTransactions scanId="scan" />);
  expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
    "/dashboard/transactions/one", "/dashboard/transactions/two",
  ]);
});

it("shows an empty state for unused scans", () => {
  query.mockReturnValue({ data: [null, []] });
  render(<LinkedTransactions scanId="scan" />);
  expect(screen.getByText("No transactions linked to this receipt.")).toBeTruthy();
});

it.each(["image/png", "application/pdf"])("previews %s inline", (contentType) => {
  query.mockReturnValue({ data: [null, { url: "/original", contentType }] });
  render(<ReceiptPreview scanId="scan" />);
  const preview = contentType === "image/png" ? screen.getByRole("img") : screen.getByTitle("Receipt PDF");
  expect(preview.getAttribute("src")).toBe("/original");
  expect(screen.getByRole("link", { name: "Open original" }).getAttribute("href")).toBe("/api/scans/scan/file");
});


it("lets the user retry after an image fails to load", () => {
  const refetch = vi.fn();
  query.mockReturnValue({ data: [null, { url: "/expired", contentType: "image/png" }], refetch });
  render(<ReceiptPreview scanId="scan" />);
  fireEvent.error(screen.getByRole("img"));
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  expect(refetch).toHaveBeenCalledOnce();
});
