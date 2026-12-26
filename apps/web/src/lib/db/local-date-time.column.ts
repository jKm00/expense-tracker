import { customType } from "drizzle-orm/pg-core";
import type { LocalDateTime } from "@/utils/local-date-time";

/**
 * A `timestamp` (without timezone) that stays the text it was saved as.
 * Drizzle's own `timestamp` turns it into a moment in time, which lands on
 * another day depending on the timezone it's read in.
 */
export const localDateTime = customType<{ data: LocalDateTime; driverData: string }>({
  dataType: () => "timestamp",
  // Postgres writes "2026-11-11 00:00:00", with decimals when there are any
  fromDriver: (value) => value.slice(0, 19).replace(" ", "T"),
});
