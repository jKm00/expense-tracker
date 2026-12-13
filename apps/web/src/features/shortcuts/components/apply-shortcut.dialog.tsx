import { LoaderButton } from "@/components/custom/loader.button";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { TransactionSource } from "@/features/transactions/transactions.models";
import { cn } from "@/lib/utils";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, Loader2, Minus, Plus } from "lucide-react";
import { Suspense, useState } from "react";
import { toast } from "sonner";
import { ShortcutWithProducts } from "../shortcuts.models";
import { shortcutMutations } from "../shortcuts.mutations";
import { shortcutQueries } from "../shortcuts.queries";
import { shortcutSummary } from "./shortcut-tile";

const PRICE_PATTERN = /^\d+(\.\d+)?$/;

export type ApplyShortcutTarget = {
  id: string;
  source: TransactionSource;
  totalPrice: string;
};

function formatApplyError(reason: string) {
  switch (reason) {
    case "SHORTCUT_NOT_FOUND":
      return "This shortcut no longer exists.";
    case "SHORTCUT_PRODUCT_NOT_FOUND":
      return "That product is no longer part of the shortcut.";
    case "SHORTCUT_PRICE_REQUIRED":
      return "Enter a price to apply this shortcut.";
    case "TRANSACTION_NOT_FOUND":
      return "This transaction no longer exists.";
    case "TRANSACTION_UNAUTHORIZED":
      return "You do not have permission to change this transaction.";
    case "PRODUCT_NOT_FOUND":
    case "PRODUCT_UNAUTHORIZED":
      return "The shortcut's product could not be found.";
    default:
      return "Could not apply the shortcut. Please try again.";
  }
}

/** The shortcut needs a price typed in before it can be applied. */
function asksPrice(
  shortcut: ShortcutWithProducts,
  transaction: ApplyShortcutTarget,
) {
  return transaction.source !== "integration" && shortcut.price == null;
}

type ToastAction = { label: string; onClick: () => void };

export function ApplyShortcutDialog({
  transaction,
  open,
  onOpenChange,
  onApplied,
  successAction,
}: {
  transaction: ApplyShortcutTarget;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onApplied?: () => void;
  /** Shown on the success toast, e.g. Undo */
  successAction?: ToastAction;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <Suspense fallback={<ApplyShortcutSkeleton />}>
          <ApplyShortcutContent
            transaction={transaction}
            successAction={successAction}
            onApplied={() => {
              onOpenChange(false);
              onApplied?.();
            }}
          />
        </Suspense>
      </DialogContent>
    </Dialog>
  );
}

function ApplyShortcutSkeleton() {
  return (
    <div className="space-y-2">
      <Skeleton className="h-6 w-40" />
      <Skeleton className="h-14 w-full" />
      <Skeleton className="h-14 w-full" />
    </div>
  );
}

function ApplyShortcutContent({
  transaction,
  successAction,
  onApplied,
}: {
  transaction: ApplyShortcutTarget;
  successAction?: ToastAction;
  onApplied: () => void;
}) {
  const {
    data: [error, shortcuts],
  } = useSuspenseQuery(shortcutQueries.getShortcutsOptions());
  const applyMutation = shortcutMutations.applyShortcut();
  const [selected, setSelected] = useState<ShortcutWithProducts | null>(null);
  const [pendingShortcutId, setPendingShortcutId] = useState<string | null>(
    null,
  );
  const fromIntegration = transaction.source === "integration";

  function apply(
    shortcut: ShortcutWithProducts,
    productId: string,
    price?: string,
  ) {
    setPendingShortcutId(shortcut.id);
    applyMutation.mutate(
      {
        shortcutId: shortcut.id,
        transactionId: transaction.id,
        productId,
        price,
      },
      {
        onSuccess: ([applyError]) => {
          if (applyError) {
            toast.error(formatApplyError(applyError.reason));
            return;
          }
          toast.success(`Applied ${shortcut.name}`, {
            action: successAction,
          });
          onApplied();
        },
        onSettled: () => setPendingShortcutId(null),
      },
    );
  }

  function pick(shortcut: ShortcutWithProducts) {
    if (shortcut.products.length > 1 || asksPrice(shortcut, transaction)) {
      setSelected(shortcut);
      return;
    }
    apply(shortcut, shortcut.products[0].id);
  }

  if (selected) {
    return (
      <ShortcutInputStep
        shortcut={selected}
        transaction={transaction}
        isPending={applyMutation.isPending}
        onBack={() => setSelected(null)}
        onApply={(productId, price) => apply(selected, productId, price)}
      />
    );
  }

  const usable = (shortcuts ?? []).filter((s) => s.products.length > 0);

  return (
    <>
      <DialogHeader>
        <DialogTitle>Apply shortcut</DialogTitle>
        <DialogDescription>
          {fromIntegration
            ? "Replaces the items. Store, date and amount stay as they are."
            : "Replaces the items, and the store when the shortcut has one."}
        </DialogDescription>
      </DialogHeader>
      {error ? (
        <p className="text-sm text-destructive">
          Could not load your shortcuts.
        </p>
      ) : usable.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          You have no shortcuts yet. Create one under Shortcuts.
        </p>
      ) : (
        <div className="-mx-2 max-h-[60vh] space-y-1 overflow-y-auto px-2">
          {usable.map((shortcut) => {
            const Icon = shortcut.type === "expense" ? Minus : Plus;
            return (
              <button
                key={shortcut.id}
                type="button"
                disabled={applyMutation.isPending}
                onClick={() => pick(shortcut)}
                className="flex min-h-14 w-full items-center gap-3 rounded-lg border border-border px-3 py-2 text-left transition-colors hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50"
              >
                <div
                  className={cn(
                    "grid size-8 shrink-0 place-items-center rounded-lg",
                    shortcut.type === "expense"
                      ? "bg-expense/10 text-expense"
                      : "bg-income/10 text-income",
                  )}
                >
                  {pendingShortcutId === shortcut.id ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Icon className="size-4" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {shortcut.name}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {shortcutSummary(shortcut)}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}

function ShortcutInputStep({
  shortcut,
  transaction,
  isPending,
  onBack,
  onApply,
}: {
  shortcut: ShortcutWithProducts;
  transaction: ApplyShortcutTarget;
  isPending: boolean;
  onBack: () => void;
  onApply: (productId: string, price?: string) => void;
}) {
  const askPrice = asksPrice(shortcut, transaction);
  const askProduct = shortcut.products.length > 1;
  const [price, setPrice] = useState(
    Math.abs(Number(transaction.totalPrice)).toFixed(2),
  );
  const normalizedPrice = price.trim().replace(",", ".");
  const priceValid = !askPrice || PRICE_PATTERN.test(normalizedPrice);

  function execute(productId: string) {
    if (!priceValid || isPending) return;
    onApply(productId, askPrice ? normalizedPrice : undefined);
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{shortcut.name}</DialogTitle>
        <DialogDescription>
          {askProduct
            ? askPrice
              ? "Enter the price, then tap a product to apply."
              : "Tap a product to apply."
            : "Enter the price."}
        </DialogDescription>
      </DialogHeader>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!askProduct) execute(shortcut.products[0].id);
        }}
        className="space-y-4"
      >
        {askPrice ? (
          <div className="space-y-1.5">
            <Label
              htmlFor="apply-shortcut-price"
              className="text-xs font-medium text-muted-foreground"
            >
              Price
            </Label>
            <Input
              id="apply-shortcut-price"
              autoFocus
              inputMode="decimal"
              placeholder="123.45"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="h-11 px-3 text-base md:h-9 md:text-sm"
            />
          </div>
        ) : null}
        {askProduct ? (
          <div
            role="group"
            aria-label="Products"
            className="grid grid-cols-2 gap-2"
          >
            {shortcut.products.map((product) => (
              <button
                key={product.id}
                type="button"
                disabled={!priceValid || isPending}
                onClick={() => execute(product.id)}
                className="min-h-11 rounded-lg border border-border px-3 py-2 text-sm transition-colors hover:bg-muted/50 disabled:pointer-events-none disabled:opacity-50"
              >
                {product.name}
              </button>
            ))}
          </div>
        ) : null}
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onBack}
            disabled={isPending}
          >
            <ArrowLeft className="size-4" />
            Back
          </Button>
          {askProduct ? null : (
            <LoaderButton
              type="submit"
              className="flex-1"
              isLoading={isPending}
              disabled={!priceValid}
            >
              Apply shortcut
            </LoaderButton>
          )}
        </div>
      </form>
    </>
  );
}
