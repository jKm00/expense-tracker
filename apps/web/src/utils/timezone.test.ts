import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { applyAppTimezone } from "./timezone";

describe("applyAppTimezone", () => {
  // 11 November picked in Oslo is saved as local midnight.
  const picked = () => new Date("2025-11-10T23:00:00Z");

  beforeEach(() => {
    vi.stubEnv("TZ", "UTC");
    vi.stubEnv("APP_TIMEZONE", "");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("reads a picked date as that day, also on a server in UTC", () => {
    expect(picked().getDate()).toBe(10);

    applyAppTimezone();

    expect(picked().getDate()).toBe(11);
  });

  it("can be configured", () => {
    vi.stubEnv("APP_TIMEZONE", "America/New_York");

    applyAppTimezone();

    expect(picked().getHours()).toBe(18);
  });
});
