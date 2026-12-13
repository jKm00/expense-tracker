import { describe, it, expect } from "vitest";
import { getAvailableReviewYear, isYearInReviewAvailable } from "./year-in-review.utils";

describe("getAvailableReviewYear", () => {
  it.each([
    ["2026-12-01T00:00:00", 2026],
    ["2026-12-13T12:00:00", 2026],
    ["2026-12-31T23:59:59", 2026],
    ["2027-12-01T08:00:00", 2027],
  ])("is available on %s", (date, year) => {
    expect(getAvailableReviewYear(new Date(date))).toBe(year);
  });

  it.each([
    "2027-01-01T00:00:00",
    "2027-06-15T12:00:00",
    "2026-11-30T23:59:59",
  ])("is unavailable on %s", (date) => {
    expect(getAvailableReviewYear(new Date(date))).toBeNull();
    expect(isYearInReviewAvailable(new Date(date))).toBe(false);
  });
});
