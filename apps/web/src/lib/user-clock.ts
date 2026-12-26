import { createMiddleware, createServerOnlyFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { readLocalDateTime, toLocalDateTime } from "@/utils/local-date-time";

const HEADER = "x-local-time";
// No clock on earth is further from UTC than 14 hours; allow some drift.
const MAX_DIFFERENCE_MS = 15 * 60 * 60 * 1000;

/** Sends the browser's clock along with every server function call. */
export const userClockMiddleware = createMiddleware({ type: "function" }).client(
  async ({ next }) => await next({ headers: { [HEADER]: toLocalDateTime(new Date()) } }),
);

/**
 * "Now" on the user's clock, for deciding what today is. Its local parts
 * (year, month, day) are the user's, so don't use it as a moment in time.
 * Falls back to the server's clock, e.g. on the first page load.
 */
export const getUserNow = createServerOnlyFn((): Date =>
  parseUserNow(getRequestHeader(HEADER)),
);

export function parseUserNow(header: string | undefined, now: Date = new Date()): Date {
  const local = header ? readLocalDateTime(header) : null;
  if (!local) return now;
  const difference = Math.abs(new Date(`${local}Z`).getTime() - now.getTime());
  return difference <= MAX_DIFFERENCE_MS ? new Date(local) : now;
}
