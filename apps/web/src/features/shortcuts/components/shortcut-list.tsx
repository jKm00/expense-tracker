import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Link } from "@tanstack/react-router";
import { MoreVertical, Pencil, Trash2, Minus, Plus } from "lucide-react";
import { useState } from "react";
import { ShortcutWithProducts } from "../shortcuts.models";
import { DeleteShortcutDialog } from "./delete-shortcut.dialog";
import { ShortcutTile, shortcutSummary } from "./shortcut-tile";

export function ShortcutList({ items }: { items: ShortcutWithProducts[] }) {
  return (
    <div className="stacked:grid stacked:gap-3 stacked:sm:grid-cols-2 split:list-panel split:divide-y">
      {items.map((shortcut) => (
        <ShortcutCard key={shortcut.id} shortcut={shortcut} />
      ))}
    </div>
  );
}

function ShortcutCard({ shortcut }: { shortcut: ShortcutWithProducts }) {
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <div className="flex items-center stacked:rounded-xl stacked:border stacked:bg-card stacked:pr-1 split:hover:bg-muted/50 has-[a:focus-visible]:outline-2 has-[a:focus-visible]:-outline-offset-2 has-[a[aria-current=page]]:bg-primary/10 has-[a[aria-current=page]]:shadow-[inset_3px_0_var(--primary)]">
      <Link
        data-split-row
        to="/dashboard/shortcuts/$id"
        params={{ id: shortcut.id }}
        resetScroll={false}
        className="stacked:hidden flex min-w-0 flex-1 items-center gap-3 px-4 py-3 focus:outline-none"
      >
        {shortcut.type === "expense" ? (
          <Minus className="size-8 shrink-0 rounded-lg bg-expense/10 p-2 text-expense" />
        ) : (
          <Plus className="size-8 shrink-0 rounded-lg bg-income/10 p-2 text-income" />
        )}
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{shortcut.name}</p>
          <p className="truncate text-xs text-muted-foreground">
            {shortcut.products.length
              ? shortcutSummary(shortcut)
              : "Products no longer available"}
          </p>
        </div>
      </Link>

      <ShortcutTile shortcut={shortcut} compact className="min-h-16 flex-1" />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            className="split:hidden"
            size="icon"
            aria-label={`Actions for ${shortcut.name}`}
          >
            <MoreVertical className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem asChild>
            <Link
              to="/dashboard/shortcuts/$id"
              params={{ id: shortcut.id }}
            >
              <Pencil className="size-4" />
              Edit
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem
            variant="destructive"
            onSelect={() => setDeleteOpen(true)}
          >
            <Trash2 className="size-4" />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <DeleteShortcutDialog
        shortcutId={shortcut.id}
        shortcutName={shortcut.name}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
      />
    </div>
  );
}
