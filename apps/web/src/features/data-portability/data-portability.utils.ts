import { readLocalDateTime, type LocalDateTime } from "@/utils/local-date-time";
import type { DataPortabilityData } from "./data-portability.dtos";

// Every purchase saved as a moment in time was made here. Purchases saved
// since then carry their own local date and time.
const LEGACY_TIMEZONE = "Europe/Oslo";

/**
 * The local date and time of an exported transaction. Files from before
 * purchases stored one hold UTC moments ("...Z") and are converted the same
 * way as the database was (see lib/db/convert-transaction-dates.ts).
 */
export function getExportedTransactionDate({
  date,
  source,
}: Pick<DataPortabilityData["transactions"][number], "date" | "source">): LocalDateTime {
  const local = readLocalDateTime(date);
  const isMoment = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(date) && date.includes("T");
  if (local && !isMoment) return local;

  const moment = new Date(date);
  // The recurring job always saved noon UTC on the right day.
  if (source === "recurring" && moment.toISOString().endsWith("T12:00:00.000Z")) {
    return moment.toISOString().slice(0, 19);
  }
  // Swedish dates are written as 2026-11-11 00:00:00.
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: LEGACY_TIMEZONE,
    dateStyle: "short",
    timeStyle: "medium",
  })
    .format(moment)
    .replace(" ", "T");
}
