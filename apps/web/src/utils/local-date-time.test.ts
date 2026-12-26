import { afterEach, describe, expect, it } from "vitest";
import {
  localDateTimeSchema,
  readLocalDateTime,
  toLocalDateTime,
} from "./local-date-time";

const originalTimezone = process.env.TZ;

afterEach(() => {
  if (originalTimezone === undefined) delete process.env.TZ;
  else process.env.TZ = originalTimezone;
});

describe("local date time", () => {
  it.each(["UTC", "Europe/Oslo", "America/Los_Angeles", "Pacific/Kiritimati"])(
    "keeps the picked day in %s",
    (timezone) => {
      process.env.TZ = timezone;

      const saved = toLocalDateTime(new Date("2026-11-11T00:00:00"));

      expect(saved).toBe("2026-11-11T00:00:00");
      expect(new Date(saved).getDate()).toBe(11);
    },
  );

  it.each([
    ["2026-11-11T00:15:00+01:00", "2026-11-11T00:15:00"],
    ["2026-11-10T21:30:00.000-05:00", "2026-11-10T21:30:00"],
    ["2026-11-11 14:33", "2026-11-11T14:33:00"],
    ["2026-11-11", "2026-11-11T00:00:00"],
    ["2026-02-31T10:00:00", null],
    ["2026-11-11T25:00:00", null],
    ["11.11.2026", null],
  ])("reads %s as the sender's own clock", (value, expected) => {
    expect(readLocalDateTime(value)).toBe(expected);
  });

  it("only accepts values without a timezone", () => {
    expect(localDateTimeSchema.safeParse("2026-11-11T00:00:00").success).toBe(true);
    expect(localDateTimeSchema.safeParse("2026-11-11T00:00:00Z").success).toBe(false);
    expect(localDateTimeSchema.safeParse("2026-11-11").success).toBe(false);
  });
});
