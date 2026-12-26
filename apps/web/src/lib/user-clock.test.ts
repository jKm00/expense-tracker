import { describe, expect, it } from "vitest";
import { parseUserNow } from "./user-clock";
import { toLocalDateTime } from "@/utils/local-date-time";

const serverNow = new Date("2026-11-30T23:30:00Z");

describe("parseUserNow", () => {
  it("uses the browser's day when it's already tomorrow there", () => {
    const now = parseUserNow("2026-12-01T00:30:00", serverNow);
    expect(toLocalDateTime(now)).toBe("2026-12-01T00:30:00");
  });

  it.each([undefined, "nonsense", "2030-01-01T00:00:00"])(
    "falls back to the server's clock for %s",
    (header) => {
      expect(parseUserNow(header, serverNow)).toBe(serverNow);
    },
  );
});
