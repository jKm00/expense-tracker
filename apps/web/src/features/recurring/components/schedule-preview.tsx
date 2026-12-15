import { format } from "date-fns";
import type { RecurringInterval } from "../recurring.models";
export function SchedulePreview({
  start,
  end,
  interval,
  active,
}: {
  start: Date;
  end?: Date | null;
  interval: RecurringInterval;
  active?: boolean;
}) {
  const repeat = {
    weekly: `every ${format(start, "EEEE")}`,
    monthly: `every month on the ${format(start, "do")}`,
    yearly: `every ${format(start, "MMMM d")}`,
  };
  return (
    <p
      aria-live="polite"
      className="rounded-lg bg-muted/50 px-3 py-2 text-sm text-muted-foreground"
    >
      {active === false ? "Paused. When active, repeats" : "Repeats"}{" "}
      {repeat[interval]}
      {end ? ` until ${format(end, "PPP")}` : ""}.
    </p>
  );
}
