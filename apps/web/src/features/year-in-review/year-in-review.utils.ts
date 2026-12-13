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

export function getBannerDismissedKey(year: number) {
  return `year-in-review-banner-dismissed-${year}`;
}
