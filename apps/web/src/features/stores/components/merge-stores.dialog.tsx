import { LoaderButton } from "@/components/custom/loader.button";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { TriangleAlert } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Store } from "../stores.models";
import { storeMutations } from "../stores.mutations";

/** Suggests the shortest selected name ("kiwi" over "kiwi 501"), ties to the most visited. */
function suggestTargetName(stores: Store[]) {
  return (
    [...stores].sort(
      (a, b) => a.name.length - b.name.length || b.visitCount - a.visitCount,
    )[0]?.name ?? ""
  );
}

export function MergeStoresDialog({
  stores,
  open,
  onOpenChange,
  onMerged,
}: {
  stores: Store[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onMerged: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {open ? (
          <MergeStoresForm
            stores={stores}
            onMerged={() => {
              onOpenChange(false);
              onMerged();
            }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function MergeStoresForm({
  stores,
  onMerged,
}: {
  stores: Store[];
  onMerged: () => void;
}) {
  const [targetName, setTargetName] = useState(() => suggestTargetName(stores));
  const [submitError, setSubmitError] = useState<string | null>(null);
  const mutation = storeMutations.mergeStores();
  const trimmedTarget = targetName.trim();
  const visitCount = stores.reduce((sum, store) => sum + store.visitCount, 0);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!trimmedTarget) {
      setSubmitError("Store name is required");
      return;
    }

    mutation.mutate(
      { sourceNames: stores.map((store) => store.name), targetName: trimmedTarget },
      {
        onSuccess: ([error]) => {
          if (error) {
            let message: string;
            const reason = error.reason;
            switch (reason) {
              case "STORE_NAME_REQUIRED":
                message = "Store name is required";
                break;
              case "STORE_MERGE_NOTHING_TO_MERGE":
                message =
                  "Pick at least one store with a different name than the one you merge into.";
                break;
              case "STORE_DB_ERROR":
                message =
                  "Something went wrong merging the stores. Nothing was changed. Please try again!";
                break;
              default:
                message = `Unexpected error: ${reason satisfies never}. Please try again!`;
            }
            setSubmitError(message);
            return;
          }

          toast.success(`Merged ${stores.length} stores into ${trimmedTarget}`);
          onMerged();
        },
      },
    );
  }

  return (
    <form onSubmit={handleSubmit}>
      <DialogHeader>
        <DialogTitle>Merge {stores.length} stores?</DialogTitle>
        <DialogDescription>
          All {visitCount} transactions and any shortcuts and recurring items using these stores get
          the name below, so the other names no longer show up as separate
          stores. They are saved as aliases, so new transactions and bank
          imports with those names get the new name too.
        </DialogDescription>
      </DialogHeader>
      <ul className="my-4 flex flex-wrap gap-1.5">
        {stores.map((store) => (
          <li
            key={store.name}
            className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground"
          >
            {store.name}
          </li>
        ))}
      </ul>
      <div className="mb-4 space-y-1.5">
        <Label htmlFor="merge-store-name">
          Store name <span className="text-destructive">*</span>
        </Label>
        <Input
          id="merge-store-name"
          value={targetName}
          maxLength={120}
          autoComplete="off"
          onChange={(event) => {
            setTargetName(event.target.value);
            setSubmitError(null);
          }}
        />
        {submitError ? (
          <p className="text-xs text-destructive">{submitError}</p>
        ) : null}
      </div>
      <div className="mb-4">
        <MergeWarning>
          {`The old store names are replaced on your transactions for good. Removing an alias later won't bring them back.`}
        </MergeWarning>
      </div>
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" size="sm">
            Keep separate
          </Button>
        </DialogClose>
        <LoaderButton
          type="submit"
          size="sm"
          isLoading={mutation.isPending}
          disabled={!trimmedTarget || mutation.isPending}
        >
          {trimmedTarget ? `Merge into ${trimmedTarget}` : "Merge stores"}
        </LoaderButton>
      </DialogFooter>
    </form>
  );
}

function MergeWarning({ children }: { children: React.ReactNode }) {
  return (
    <Alert variant="destructive" className="border-destructive/30 bg-destructive/5">
      <TriangleAlert />
      <AlertTitle>This can&apos;t be undone</AlertTitle>
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  );
}
