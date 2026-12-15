import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useId } from "react";

export function RecurringStatusSwitch({
  checked,
  onCheckedChange,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        Status
      </Label>
      <Button
        id={id}
        type="button"
        role="switch"
        aria-label="Active schedule"
        aria-checked={checked}
        variant="outline"
        className="group w-full justify-between font-normal"
        onClick={() => onCheckedChange(!checked)}
      >
        {checked ? "Active" : "Paused"}
        <span className="flex h-5 w-9 items-center rounded-full bg-muted-foreground/40 p-0.5 group-aria-checked:bg-primary motion-safe:transition-colors">
          <span className="size-4 rounded-full bg-background shadow-sm group-aria-checked:translate-x-4 motion-safe:transition-transform" />
        </span>
      </Button>
    </div>
  );
}
