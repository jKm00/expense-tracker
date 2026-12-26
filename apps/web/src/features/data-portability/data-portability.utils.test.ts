import { describe, expect, it } from "vitest";
import { getExportedTransactionDate } from "./data-portability.utils";

describe("getExportedTransactionDate", () => {
  it.each([
    ["new export", "2026-11-11T00:00:00", "manual", "2026-11-11T00:00:00"],
    ["old export in winter", "2026-11-10T23:00:00.000Z", "manual", "2026-11-11T00:00:00"],
    ["old export in summer", "2026-07-10T22:00:00.000Z", "manual", "2026-07-11T00:00:00"],
    ["old recurring item", "2026-11-11T12:00:00.000Z", "recurring", "2026-11-11T12:00:00"],
    ["edited recurring item", "2026-11-10T23:00:00.000Z", "recurring", "2026-11-11T00:00:00"],
  ] as const)("%s", (_name, date, source, expected) => {
    expect(getExportedTransactionDate({ date, source })).toBe(expected);
  });
});
