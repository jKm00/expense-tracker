const DEFAULT_TIMEZONE = "Europe/Oslo";

/**
 * Makes the server read dates in the app's timezone instead of its own.
 *
 * A date picked in the browser is saved as local midnight, which is still the
 * day before in UTC. A server running in UTC would then put the purchase on
 * the wrong day (or month) wherever it groups by date, e.g. in the report.
 */
export function applyAppTimezone() {
  process.env.TZ = process.env.APP_TIMEZONE || DEFAULT_TIMEZONE;
}
