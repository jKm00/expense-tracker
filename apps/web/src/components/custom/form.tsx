import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { LoaderButton } from "./loader.button";
import {
  PageHeader,
  PageHeaderBackButton,
  PageHeaderTitle,
} from "./page-header";
import type { LucideIcon } from "lucide-react";
import type { ReactNode, FormEventHandler } from "react";

export function FormPage({
  title,
  wide,
  fill,
  children,
}: {
  title: string;
  wide?: boolean;
  fill?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-[calc(100dvh-8.5rem)] md:min-h-[calc(100dvh-4rem)]">
      <div
        className={`m-auto w-full min-w-0 space-y-5 ${fill ? "flex min-h-[inherit] flex-col" : ""} ${wide ? "max-w-4xl" : "max-w-2xl"}`}
      >
        <PageHeader>
          <PageHeaderBackButton />
          <PageHeaderTitle>{title}</PageHeaderTitle>
        </PageHeader>
        {children}
      </div>
    </div>
  );
}
export function FormDialog({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      {children}
    </>
  );
}
export function FormCard({
  fill,
  onSubmit,
  children,
}: {
  fill?: boolean;
  onSubmit: FormEventHandler<HTMLFormElement>;
  children: ReactNode;
}) {
  return (
    <form
      className={fill ? "flex grow flex-col" : undefined}
      onSubmit={onSubmit}
    >
      <Card className={fill ? "grow" : undefined}>{children}</Card>
    </form>
  );
}
export { CardFooter as FormFooter };
export function FormSectionTitle({
  icon: Icon,
  children,
}: {
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <CardTitle className="flex items-center gap-2">
      <Icon aria-hidden className="size-4 text-muted-foreground" />
      {children}
    </CardTitle>
  );
}
export function FormSection({
  fill,
  icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: ReactNode;
  fill?: boolean;
  children: ReactNode;
}) {
  return (
    <section className={`@container/section flex min-w-0 flex-col gap-4 not-first:border-t not-first:pt-4 ${fill ? "grow" : ""}`}>
      <CardHeader>
        <FormSectionTitle icon={icon}>{title}</FormSectionTitle>
      </CardHeader>
      <CardContent
        className={fill ? "flex grow flex-col gap-1.5" : "space-y-4"}
      >
        {children}
      </CardContent>
    </section>
  );
}
export function FormRow({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 @md/section:grid-cols-2">{children}</div>;
}
export function FormField({ children }: { children: ReactNode }) {
  return <div className="min-w-0 space-y-1.5">{children}</div>;
}
export function RequiredMark() {
  return (
    <span className="text-primary">
      <span aria-hidden="true">*</span>
      <span className="sr-only"> required</span>
    </span>
  );
}
export function FormFieldLabel({
  required,
  htmlFor,
  children,
}: {
  required?: boolean;
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <Label
      htmlFor={htmlFor}
      className="gap-1 text-xs font-medium text-muted-foreground"
    >
      {children}{" "}
      {required && <RequiredMark />}
    </Label>
  );
}
export function FormFieldError({ children }: { children: ReactNode }) {
  return children ? (
    <p role="alert" className="text-destructive text-xs mt-1">
      {children}
    </p>
  ) : null;
}
export function FormActions({
  pending,
  disabled,
  error,
  cancelDisabled,
  onCancel,
  cancelLabel = "Cancel",
  children,
  onSubmit,
}: {
  pending: boolean;
  disabled?: boolean;
  error?: string | null;
  cancelDisabled?: boolean;
  onCancel?: () => void;
  cancelLabel?: string;
  children: ReactNode;
  onSubmit?: () => void;
}) {
  return (
    <div className="w-full space-y-2">
      <FormFieldError>{error}</FormFieldError>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {onCancel && (
          <Button
            type="button"
            variant="outline"
            disabled={pending || cancelDisabled}
            onClick={onCancel}
          >
            {cancelLabel}
          </Button>
        )}
        <LoaderButton
          type={onSubmit ? "button" : "submit"}
          onClick={onSubmit}
          isLoading={pending}
          disabled={disabled}
        >
          {children}
        </LoaderButton>
      </div>
    </div>
  );
}
