import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { EmptyState, EmptyStateMessage } from "@/components/custom/empty-state";
import { Link, useNavigate } from "@tanstack/react-router";
import { ChevronRight, Merge, Store as StoreIcon, X } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { normalizeName } from "@/utils/normalize-name";
import { Store, StoreAlias } from "../stores.models";
import { storeMutations } from "../stores.mutations";
import { MergeStoresDialog } from "./merge-stores.dialog";

function matchesSearch(store: Store, normalizedSearch: string) {
  if (!normalizedSearch) return true;
  return [store.name, ...store.aliases.map((alias) => alias.name)].some(
    (name) => normalizeName(name).includes(normalizedSearch),
  );
}

export function StoreList({
  stores,
  wide,
}: {
  stores: Store[];
  wide: boolean;
}) {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [mergeOpen, setMergeOpen] = useState(false);

  const normalizedSearch = normalizeName(search);
  const visibleStores = useMemo(
    () => stores.filter((store) => matchesSearch(store, normalizedSearch)),
    [stores, normalizedSearch],
  );
  // Stores can disappear after a merge; only count the ones still listed
  const selectedStores = stores.filter((store) => selected.has(store.name));

  function toggle(name: string, checked: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      if (checked) next.add(name);
      else next.delete(name);
      return next;
    });
  }

  if (stores.length === 0) {
    return (
      <EmptyState icon={StoreIcon}>
        <EmptyStateMessage>
          No stores yet. Stores show up here once you add a store to a
          transaction.
        </EmptyStateMessage>
      </EmptyState>
    );
  }

  return (
    <div className={wide ? "flex h-full flex-col gap-4" : "space-y-4"}>
      <p className="text-sm text-muted-foreground">
        Select the stores that are really the same place and merge them into one
        name. Removing an alias later only affects new transactions; past ones
        keep the merged name.
      </p>
      <div className="flex items-center gap-2">
        <Input
          aria-label="Search stores"
          placeholder="Search..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <Button
          size="sm"
          className="h-9 shrink-0"
          disabled={selectedStores.length < 2}
          onClick={() => setMergeOpen(true)}
        >
          <Merge className="size-4" />
          {selectedStores.length < 2
            ? "Select stores to merge"
            : `Merge ${selectedStores.length}`}
        </Button>
      </div>
      {visibleStores.length === 0 ? (
        <EmptyState icon={StoreIcon}>
          <EmptyStateMessage>No stores match your search</EmptyStateMessage>
        </EmptyState>
      ) : (
        <ul
          key={normalizedSearch}
          className={`rounded-xl border border-border/60 bg-card ${wide ? "min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:thin]" : "overflow-hidden"}`}
        >
          {visibleStores.map((store, idx) => (
            <li
              key={store.name}
              className={
                idx !== visibleStores.length - 1
                  ? "border-b border-border/40"
                  : ""
              }
            >
              <StoreRow
                wide={wide}
                store={store}
                checked={selected.has(store.name)}
                onCheckedChange={(checked) => toggle(store.name, checked)}
              />
            </li>
          ))}
        </ul>
      )}
      <MergeStoresDialog
        stores={selectedStores}
        open={mergeOpen}
        onOpenChange={setMergeOpen}
        onMerged={() => {
          setSelected(new Set());
          if (wide)
            void navigate({
              to: "/dashboard/stores",
              replace: true,
              resetScroll: false,
            });
        }}
      />
    </div>
  );
}

function StoreRow({
  wide,
  store,
  checked,
  onCheckedChange,
}: {
  wide: boolean;
  store: Store;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  const id = `store-${store.name}`;

  if (wide)
    return (
      <div className="flex items-center gap-3 pl-4 hover:bg-muted/50 has-[a[aria-current=page]]:bg-primary/10 has-[a[aria-current=page]]:shadow-[inset_3px_0_var(--primary)]">
        <Checkbox
          aria-label={`Select ${store.name} for merging`}
          checked={checked}
          onCheckedChange={(value) => onCheckedChange(value === true)}
        />
        <Link
          data-split-row
          to="/dashboard/stores"
          search={{ store: store.name }}
          resetScroll={false}
          className="flex min-w-0 flex-1 items-center gap-3 py-3 pr-4"
        >
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{store.name}</p>
            <p className="text-xs text-muted-foreground">
              {store.visitCount}{" "}
              {store.visitCount === 1 ? "transaction" : "transactions"} ·{" "}
              {store.aliases.length}{" "}
              {store.aliases.length === 1 ? "alias" : "aliases"}
            </p>
          </div>
          <ChevronRight className="size-3.5 text-muted-foreground" />
        </Link>
      </div>
    );
  return (
    <div className="flex items-start gap-3 px-4 py-3">
      <Checkbox
        id={id}
        className="mt-0.5"
        checked={checked}
        onCheckedChange={(value) => onCheckedChange(value === true)}
      />
      <div className="min-w-0 flex-1">
        <label htmlFor={id} className="block cursor-pointer">
          <span className="block truncate text-sm font-medium">
            {store.name}
          </span>
          <span className="block text-xs text-muted-foreground">
            {store.visitCount === 0
              ? "No transactions yet · used on shortcuts, recurring items or aliases"
              : `${store.visitCount} transaction${store.visitCount !== 1 ? "s" : ""}`}
            {store.lastVisitedAt
              ? ` · last ${new Date(store.lastVisitedAt).toLocaleDateString(
                  "en-UK",
                  {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  },
                )}`
              : ""}
          </span>
        </label>
        {store.aliases.length > 0 ? <StoreAliases store={store} /> : null}
      </div>
    </div>
  );
}

export function StoreAliases({ store }: { store: Store }) {
  return (
    <div className="mt-2 space-y-1.5">
      <p className="text-xs text-muted-foreground">
        New transactions with these names are saved as {store.name}:
      </p>
      <ul
        className="flex flex-wrap gap-1.5"
        aria-label={`Aliases of ${store.name}`}
      >
        {store.aliases.map((alias) => (
          <li key={alias.id}>
            <AliasChip alias={alias} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function AliasChip({ alias }: { alias: StoreAlias }) {
  const mutation = storeMutations.deleteStoreAlias();

  function handleRemove() {
    mutation.mutate(
      { aliasId: alias.id },
      {
        onSuccess: ([error]) => {
          if (error) {
            const reason = error.reason;
            switch (reason) {
              case "STORE_ALIAS_NOT_FOUND":
                toast.error("This alias no longer exists.");
                break;
              case "STORE_DB_ERROR":
                toast.error("Couldn't remove the alias. Please try again!");
                break;
              default:
                toast.error(
                  `Unexpected error: ${reason satisfies never}. Please try again!`,
                );
            }
            return;
          }
          toast.success(
            `'${alias.name}' is no longer saved as ${alias.storeName}`,
            {
              description: `Only new transactions are affected. Past ones stay ${alias.storeName}.`,
            },
          );
        },
      },
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-muted py-0.5 pl-2 pr-0.5 text-xs text-muted-foreground">
      {alias.name}
      <button
        type="button"
        className="grid size-5 place-items-center rounded hover:bg-background disabled:opacity-50"
        disabled={mutation.isPending}
        onClick={handleRemove}
        aria-label={`Stop saving ${alias.name} as ${alias.storeName}`}
      >
        <X className="size-3" />
      </button>
    </span>
  );
}
