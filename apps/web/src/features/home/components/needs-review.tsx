import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ApplyShortcutDialog,
  ApplyShortcutTarget,
} from "@/features/shortcuts/components/apply-shortcut.dialog";
import { transactionQueries } from "@/features/transactions/transactions.queries";
import { formatAmount } from "@/utils/format";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ChevronRight, TriangleAlert, Zap } from "lucide-react";
import { useEffect, useState } from "react";

export function NeedsReview() {
  const {
    data: [error, transactions],
  } = useSuspenseQuery(
    transactionQueries.getTransactionsNeedingReviewOptions(),
  );
  const [open, setOpen] = useState(false);
  const [applyTarget, setApplyTarget] = useState<ApplyShortcutTarget | null>(
    null,
  );
  const items = transactions ?? [];

  // Close the list once the last transaction has been reviewed
  useEffect(() => {
    if (items.length === 0) setOpen(false);
  }, [items.length]);

  // Nothing to review, or the count could not load: the home page stays quiet
  // rather than showing an error for an optional prompt.
  if (error || items.length === 0) return null;

  const label = `${items.length} transaction${items.length === 1 ? " needs" : "s need"} review`;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex min-h-12 w-full items-center gap-3 rounded-xl border border-yellow-500/40 bg-yellow-500/10 px-4 py-2 text-left transition-colors hover:bg-yellow-500/15 focus-visible:outline-2 focus-visible:outline-ring"
      >
        <TriangleAlert className="size-4 shrink-0 text-yellow-600 dark:text-yellow-400" />
        <span className="flex-1 text-sm font-medium">{label}</span>
        <ChevronRight className="size-4 text-muted-foreground" />
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Needs review</DialogTitle>
            <DialogDescription>
              Apply a shortcut, or open a transaction to edit it or scan the
              receipt.
            </DialogDescription>
          </DialogHeader>
          <ul className="-mx-2 max-h-[60vh] divide-y divide-border overflow-y-auto px-2">
            {items.map((transaction) => (
              <li key={transaction.id} className="flex items-center gap-2 py-2">
                <Link
                  to="/dashboard/transactions/$id"
                  params={{ id: transaction.id }}
                  className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-lg px-2 transition-colors hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {transaction.store || "Transaction"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(transaction.date).toLocaleString("en-UK", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                  <span className="text-sm font-semibold tabular-nums">
                    {formatAmount(transaction.totalPrice, { sign: true })}
                  </span>
                </Link>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setApplyTarget(transaction)}
                >
                  <Zap className="size-4" />
                  Shortcut
                </Button>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>

      {applyTarget ? (
        <ApplyShortcutDialog
          transaction={applyTarget}
          open
          onOpenChange={(next) => {
            if (!next) setApplyTarget(null);
          }}
        />
      ) : null}
    </>
  );
}
