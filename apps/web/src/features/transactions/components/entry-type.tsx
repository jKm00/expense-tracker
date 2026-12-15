import { Check, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { EntryType } from "../transactions.models";

export function EntryTypeButtons({
  value,
  onChange,
  disabled,
}: {
  value?: EntryType;
  onChange: (value: EntryType) => void;
  disabled?: boolean;
}) {
  return (
    <div
      role="group"
      aria-label="Transaction type"
      className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] gap-2"
    >
      {(["expense", "income"] as const).map((type) => {
        const expense = type === "expense";
        const Icon = expense ? Minus : Plus;
        return (
          <Button
            key={type}
            type="button"
            disabled={disabled}
            aria-pressed={value === undefined ? undefined : value === type}
            variant="outline"
            onClick={() => onChange(type)}
            className={
              expense
                ? "aria-pressed:border-expense! aria-pressed:ring-1 aria-pressed:ring-expense aria-pressed:bg-expense/10 aria-pressed:text-expense hover:bg-expense/10 hover:text-expense"
                : "aria-pressed:border-income! aria-pressed:ring-1 aria-pressed:ring-income aria-pressed:bg-income/10 aria-pressed:text-income hover:bg-income/10 hover:text-income"
            }
          >
            <Icon className={expense ? "text-expense" : "text-income"} />
            {expense ? "Expense" : "Income"}
            {value !== undefined && (
              <Check
                aria-hidden
                className={value === type ? undefined : "invisible"}
              />
            )}
          </Button>
        );
      })}
    </div>
  );
}
