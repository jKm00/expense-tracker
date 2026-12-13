import { Form } from "@/components/custom/form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tag } from "../tags.models";
import { LoaderButton } from "@/components/custom/loader.button";
import { useState } from "react";
import { wait } from "@/utils";
import { EditTagFields, useEditTagForm } from "./edit-tag.form";

export function EditTagDialog({
  tag,
  children,
}: {
  tag: Tag;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const { form, mutation, submitError, onSubmit, discardChanges } =
    useEditTagForm(tag, () => handleOpenChange(false));

  async function handleOpenChange(isOpen: boolean) {
    setOpen(isOpen);
    if (!isOpen) {
      await wait(100);
      discardChanges();
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="size-8 p-0">
          {children}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-sm">
        <Form onSubmit={onSubmit}>
          <DialogHeader>
            <DialogTitle>Edit Tag</DialogTitle>
            <DialogDescription>
              Make changes to your tag here. Click save when you&apos;re done.
            </DialogDescription>
          </DialogHeader>
          <div className="my-4 space-y-4">
            <EditTagFields form={form} />
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" size="sm">Cancel</Button>
            </DialogClose>
            <LoaderButton
              type="submit"
              size="sm"
              isLoading={mutation.isPending}
              disabled={!form.formState.isDirty || mutation.isPending}
            >
              Save changes
            </LoaderButton>
          </DialogFooter>
          {submitError ? (
            <p className="mt-3 text-xs text-destructive">{submitError}</p>
          ) : null}
        </Form>
      </DialogContent>
    </Dialog>
  );
}
