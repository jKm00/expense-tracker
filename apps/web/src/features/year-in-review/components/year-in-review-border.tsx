// Festive border in the active theme's chart colors: the fill color covers the
// padding box and a conic gradient shows through the transparent border. The
// gradient's start angle is animated, which makes the colors travel clockwise.
const BORDER_CSS = `
@property --yir-angle {
  syntax: "<angle>";
  inherits: false;
  initial-value: 0deg;
}
.yir-border {
  --yir-fill: var(--card);
  border: 1px solid transparent;
  background:
    linear-gradient(var(--yir-fill), var(--yir-fill)) padding-box,
    conic-gradient(
      from var(--yir-angle),
      var(--chart-1), var(--chart-2), var(--chart-3),
      var(--chart-4), var(--chart-5), var(--chart-1)
    ) border-box;
  animation: yir-border-spin 6s linear infinite;
}
a:hover > .yir-border {
  --yir-fill: color-mix(in oklab, var(--muted) 50%, var(--card));
}
@keyframes yir-border-spin {
  to { --yir-angle: 360deg; }
}
@media (prefers-reduced-motion: reduce) {
  .yir-border { animation: none; }
}
`;

/** Classes to put on a Card so it gets the animated border. */
export const YEAR_IN_REVIEW_BORDER_CLASS = "yir-border ring-0";

/** Render once inside anything that uses YEAR_IN_REVIEW_BORDER_CLASS. */
export function YearInReviewBorderStyle() {
  return <style>{BORDER_CSS}</style>;
}
