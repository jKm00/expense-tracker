import {
  FormField,
  FormFieldError,
  FormFieldLabel,
} from "@/components/custom/form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useEffect, useState, type KeyboardEvent } from "react";
import { toast } from "sonner";

type Alias = { id: string; name: string };

/** Called when the server has answered, with the message to show if it refused. */
type OnSettled = (error: string | null) => void;

/** Lists, adds, renames and removes the alternate names of a product or tag. */
export function AliasManager({
  aliases,
  noun,
  placeholder,
  emptyMessage,
  onAdd,
  onUpdate,
  onDelete,
  isAdding,
  isUpdating,
  isDeleting,
  onDirtyChange,
}: {
  aliases: Alias[];
  /** What the aliases belong to, e.g. "product". */
  noun: string;
  placeholder: string;
  emptyMessage: string;
  onAdd: (name: string, onSettled: OnSettled) => void;
  onUpdate: (aliasId: string, name: string, onSettled: OnSettled) => void;
  onDelete: (aliasId: string, onSettled: OnSettled) => void;
  isAdding: boolean;
  isUpdating: boolean;
  isDeleting: boolean;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const [aliasName, setAliasName] = useState("");
  const [aliasFieldError, setAliasFieldError] = useState<string | null>(null);
  const [editingAliasId, setEditingAliasId] = useState<string | null>(null);
  const [editingAliasName, setEditingAliasName] = useState("");
  const [editingAliasOriginalName, setEditingAliasOriginalName] = useState("");
  const [editingAliasError, setEditingAliasError] = useState<string | null>(null);

  function handleAddAlias() {
    if (aliasName.trim().length === 0) {
      setAliasFieldError("Alias name is required");
      return;
    }

    setAliasFieldError(null);
    onAdd(aliasName, (error) => {
      if (error) {
        setAliasFieldError(error);
        toast.error(error);
        return;
      }

      setAliasName("");
      setAliasFieldError(null);
      toast.success("Alias added");
    });
  }

  function handleStartEditAlias(alias: Alias) {
    setEditingAliasId(alias.id);
    setEditingAliasName(alias.name);
    setEditingAliasOriginalName(alias.name);
    setEditingAliasError(null);
  }

  function handleCancelEditAlias() {
    setEditingAliasId(null);
    setEditingAliasName("");
    setEditingAliasOriginalName("");
    setEditingAliasError(null);
  }

  function handleSaveEditedAlias() {
    if (!editingAliasId) {
      return;
    }

    if (editingAliasName.trim().length === 0) {
      setEditingAliasError("Alias name is required");
      return;
    }

    setEditingAliasError(null);
    onUpdate(editingAliasId, editingAliasName, (error) => {
      if (error) {
        setEditingAliasError(error);
        toast.error(error);
        return;
      }

      toast.success("Alias updated");
      handleCancelEditAlias();
    });
  }

  function handleDeleteAlias(aliasId: string) {
    onDelete(aliasId, (error) => {
      if (error) {
        toast.error(error);
        return;
      }

      if (editingAliasId === aliasId) {
        handleCancelEditAlias();
      }
      toast.success("Alias removed");
    });
  }

  function handleAddAliasKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      handleAddAlias();
    }
    if (event.key === "Escape") {
      setAliasName("");
      setAliasFieldError(null);
    }
  }

  function handleEditAliasKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      handleSaveEditedAlias();
    }
    if (event.key === "Escape") {
      event.preventDefault();
      handleCancelEditAlias();
    }
  }

  const isSavingAnyAlias = isAdding || isUpdating || isDeleting;
  const isEditingAliasDirty = editingAliasName !== editingAliasOriginalName;

  const isDirty = isEditingAliasDirty || aliasName.trim().length > 0;
  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Aliases</CardTitle>
        <CardDescription>
          Add alternate names for this {noun} to improve search
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <FormField>
          <FormFieldLabel>Add alias</FormFieldLabel>
          <div className="flex gap-2">
            <Input
              value={aliasName}
              onChange={(e) => {
                setAliasName(e.target.value);
                if (aliasFieldError) {
                  setAliasFieldError(null);
                }
              }}
              onKeyDown={handleAddAliasKeyDown}
              placeholder={placeholder}
              disabled={isAdding}
            />
            <Button
              type="button"
              size="sm"
              onClick={handleAddAlias}
              disabled={isAdding}
            >
              <Plus className="size-3.5" />
              Add
            </Button>
          </div>
          <FormFieldError>{aliasFieldError}</FormFieldError>
        </FormField>

        <div className="space-y-2">
          {aliases.length === 0 ? (
            <div className="rounded-lg border border-dashed bg-muted/20 px-4 py-5 text-center">
              <div className="mx-auto mb-2 flex size-9 items-center justify-center rounded-full bg-background text-muted-foreground ring-1 ring-border">
                <Search className="size-4" />
              </div>
              <p className="text-sm font-medium">No aliases yet</p>
              <p className="mx-auto mt-1 max-w-sm text-xs text-muted-foreground">
                {emptyMessage}
              </p>
            </div>
          ) : (
            aliases.map((alias) => {
              const isEditing = editingAliasId === alias.id;

              if (isEditing) {
                return (
                  <div key={alias.id} className="rounded-lg border p-2">
                    <div className="flex items-center gap-2">
                      <Input
                        value={editingAliasName}
                        onChange={(e) => {
                          setEditingAliasName(e.target.value);
                          if (editingAliasError) {
                            setEditingAliasError(null);
                          }
                        }}
                        onKeyDown={handleEditAliasKeyDown}
                        autoFocus
                      />
                      <Button
                        type="button"
                        size="sm"
                        onClick={handleSaveEditedAlias}
                        disabled={!isEditingAliasDirty || isUpdating}
                      >
                        Save
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={handleCancelEditAlias}
                        disabled={isUpdating}
                      >
                        Cancel
                      </Button>
                    </div>
                    <FormFieldError>{editingAliasError}</FormFieldError>
                  </div>
                );
              }

              return (
                <div
                  key={alias.id}
                  className="flex items-center justify-between rounded-lg border px-3 py-2"
                >
                  <Badge variant="secondary" className="max-w-[70%] truncate">
                    {alias.name}
                  </Badge>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleStartEditAlias(alias)}
                      disabled={isSavingAnyAlias}
                    >
                      <Pencil className="size-3.5" />
                      Edit
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDeleteAlias(alias.id)}
                      disabled={isSavingAnyAlias}
                    >
                      <Trash2 className="size-3.5" />
                      Delete
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </CardContent>
    </Card>
  );
}
