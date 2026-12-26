import dayjs, { type Dayjs } from "dayjs";
import z from "zod";

/**
 * A date and time as the user's clock showed it: "2026-11-11T00:00:00".
 *
 * Purchase dates are stored and sent like this, without a timezone and never
 * converted, so a purchase stays on the day its user picked wherever the
 * server runs or the user travels. Use a `Date`/`timestamptz` for moments in
 * time (created at, expires at), and this for dates a person chose.
 *
 * Values sort correctly as plain strings, and `dayjs(value)` and
 * `new Date(value)` read them back with the same day and time everywhere.
 */
export type LocalDateTime = string;

const FORMAT = "YYYY-MM-DDTHH:mm:ss";
const PATTERN = /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2})(:\d{2})?)?/;

/** What the clock shows for this date where the code runs. */
export function toLocalDateTime(date: Date | Dayjs): LocalDateTime {
  return dayjs(date).format(FORMAT);
}

/**
 * Reads the date and time written in an ISO-like string, ignoring a UTC
 * offset: "2026-11-11T00:00:00+01:00" was the 11th for whoever wrote it.
 * Null when it isn't a real date.
 */
export function readLocalDateTime(value: string): LocalDateTime | null {
  const match = value.trim().match(PATTERN);
  if (!match) return null;
  const [, day, time = "00:00", seconds = ":00"] = match;
  const local = `${day}T${time}${seconds}`;
  // Read as UTC, which has no clock changes, to reject dates like 31 February.
  const parsed = new Date(`${local}Z`);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 19) === local ? local : null;
}

export const localDateTimeSchema = z
  .string()
  .refine((value) => readLocalDateTime(value) === value, {
    message: "Must be a local date and time, like 2026-11-11T00:00:00",
  });
