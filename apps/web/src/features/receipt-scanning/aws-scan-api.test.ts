import { afterEach, expect, it, vi } from "vitest";
import { awsScanApi, ScanNotFoundError } from "./aws-scan-api";

vi.mock("@/config/env", () => ({
  env: { AWS_SCAN_API_URL: "https://example.invalid", AWS_SCAN_API_TOKEN: "test" },
}));

afterEach(() => vi.unstubAllGlobals());

it("only treats a scan API not_found response as an already deleted scan", async () => {
  const request = vi.fn()
    .mockResolvedValueOnce(Response.json({ error: { code: "not_found" } }, { status: 404 }))
    .mockResolvedValueOnce(new Response("Unknown route", { status: 404 }))
    .mockResolvedValueOnce(Response.json({ error: { code: "conflict" } }, { status: 409 }));
  vi.stubGlobal("fetch", request);
  const remove = () => awsScanApi.request("owner", "/scans/receipt", { method: "DELETE" });
  await expect(remove()).rejects.toBeInstanceOf(ScanNotFoundError);
  await expect(remove()).rejects.not.toBeInstanceOf(ScanNotFoundError);
  await expect(remove()).rejects.not.toBeInstanceOf(ScanNotFoundError);
});
