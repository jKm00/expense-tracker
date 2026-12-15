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

export function ShortcutList({
  items,
  wide = false,
}: {
  items: ShortcutWithProducts[];
  wide?: boolean;
}) {
  if (wide)
    return (
      <div className="min-h-0 flex-1 divide-y overflow-y-auto overscroll-contain rounded-xl border bg-card [scrollbar-width:thin]">
        {items.map((shortcut) => (
          <div
            key={shortcut.id}
            className="flex items-center has-[a[aria-current=page]]:bg-primary/10 has-[a[aria-current=page]]:shadow-[inset_3px_0_var(--primary)]"
          >
            <Link
              data-split-row
              to="/dashboard/shortcuts/$id/edit"
              params={{ id: shortcut.id }}
              resetScroll={false}
              className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3 hover:bg-muted/50"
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
            <ShortcutTile shortcut={shortcut} compact />
          </div>
        ))}
      </div>
    );
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {items.map((shortcut) => (
        <ShortcutCard key={shortcut.id} shortcut={shortcut} />
      ))}
    </div>
  );
}

function ShortcutCard({ shortcut }: { shortcut: ShortcutWithProducts }) {
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <div className="flex items-center rounded-xl border border-border bg-card pr-1">
      <ShortcutTile shortcut={shortcut} className="min-h-16 flex-1" />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Actions for ${shortcut.name}`}
          >
            <MoreVertical className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem asChild>
            <Link
              to="/dashboard/shortcuts/$id/edit"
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
