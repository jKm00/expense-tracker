import {
  buildDailyExpensesData,
  type CalculationTransaction,
} from "@/features/analytics/analytics.calculations";

export function monthlySpending(
  current: CalculationTransaction[],
  previous: CalculationTransaction[],
  today: Date,
) {
  const year = today.getFullYear();
  const month = today.getMonth();
  const days = buildDailyExpensesData(current, previous, month, year);
  const comparisonDay = Math.min(
    today.getDate(),
    new Date(year, month, 0).getDate(),
  );
  let total = 0;
  let previousTotal = 0;
  const points = days
    .filter(({ day }) => day <= today.getDate())
    .map(({ day, value, comparison }) => {
      total += value;
      if (day <= comparisonDay) previousTotal += comparison;
      return { day, total, daily: value };
    });
  const comparable = points.find((point) => point.day === comparisonDay);
  return {
    points,
    comparisonDay,
    difference:
      Math.round(((comparable?.total ?? 0) - previousTotal) * 100) / 100,
  };
}
