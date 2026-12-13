/**
 * Year in Review is seasonal: it switches on every year on December
 * `YEAR_IN_REVIEW_START_DAY` and switches off on January 1st, so no deploy is
 * needed to turn it on or off.
 */
export const YEAR_IN_REVIEW_START_DAY = 1;
const DECEMBER = 11;

/** The year whose review is available right now, or null outside the window. */
export function getAvailableReviewYear(now: Date = new Date()): number | null {
  const inWindow =
    now.getMonth() === DECEMBER && now.getDate() >= YEAR_IN_REVIEW_START_DAY;
  return inWindow ? now.getFullYear() : null;
}

export function isYearInReviewAvailable(now: Date = new Date()): boolean {
  return getAvailableReviewYear(now) !== null;
}

/**
 * localStorage key holding the last year whose banner was dismissed. A new
 * year doesn't match the stored one, so the banner shows again each December.
 */
export const BANNER_DISMISSED_YEAR_KEY = "year-in-review-banner-dismissed-year";

/** Stable key for a year-overview item: its id, or its name when it has none (stores). */
export function getYearDetailsItemKey(item: { id: string | null; name: string }): string {
  return item.id ?? `name:${item.name}`;
}

const SHORT_MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/** Chart rows for twelve monthly amounts, index 0-11. */
export function toMonthlyChartData(monthly: number[]) {
  return monthly.map((amount, month) => ({ label: SHORT_MONTHS[month], amount }));
}
