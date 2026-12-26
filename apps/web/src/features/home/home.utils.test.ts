import { describe, expect, it } from "vitest";
import { monthlySpending } from "./home.utils";

function expense(month: number, day: number, price: string) {
  return {
    date: `2026-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}T12:00:00`,
    source: "manual" as const,
    entries: [{ price, quantity: 2, type: "expense" as const }],
  };
}

describe("monthlySpending", () => {
  it("carries spending over quiet days and excludes future entries", () => {
    const { points, difference } = monthlySpending(
      [expense(2, 1, "10"), expense(2, 3, "100")],
      [expense(1, 2, "15"), expense(1, 4, "40")],
      new Date(2026, 2, 2),
    );
    expect(points).toEqual([
      { day: 1, daily: 20, total: 20 },
      { day: 2, daily: 0, total: 20 },
    ]);
    expect(difference).toBe(-10);
  });
  it("compares only the days shared with February", () => {
    const { points, comparisonDay, difference } = monthlySpending(
      [expense(2, 28, "5"), expense(2, 31, "22")],
      [expense(1, 28, "4")],
      new Date(2026, 2, 31),
    );
    expect(comparisonDay).toBe(28);
    expect(difference).toBe(2);
    expect(points.at(-1)?.total).toBe(54);
  });
});
