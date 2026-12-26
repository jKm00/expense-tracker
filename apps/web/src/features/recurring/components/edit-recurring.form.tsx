import { UnexpectedError } from "@/components/custom/errors/unexpected-error";
import {
  FormCard,
  FormFooter,
  FormSection,
  FormActions,
  FormRow,
  FormField,
  FormFieldError,
  FormFieldLabel,
} from "@/components/custom/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, Controller } from "react-hook-form";
import {
  updateRecurringSchema,
  type UpdateRecurringDTO,
} from "../recurring.dtos";
import { RecurringWithProduct } from "../recurring.models";
import { recurringIntervals } from "../recurring.models";
import { EntryTypeButtons } from "@/features/transactions/components/entry-type";
import { Receipt, CalendarDays } from "lucide-react";
import { SchedulePreview } from "./schedule-preview";

import { recurringMutations } from "../recurring.mutations";
import { toast } from "sonner";
import { ProductSelect } from "@/components/custom/product-select";
import { Product } from "@/features/products/products.models";
import { RecurringStatusSwitch } from "./recurring-status-switch";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { ChevronDownIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { productQueries } from "@/features/products/products.queries";
import { fromNoonUTC, normalizeToNoonUTC } from "@/utils/date";

function toFormValues(recurring: RecurringWithProduct) {
  return {
    product: { id: recurring.productId, name: recurring.products?.name ?? "" },
    store: recurring.store ?? "",
    price: recurring.price,
    interval: recurring.interval,
    type: recurring.type,
    start: fromNoonUTC(new Date(recurring.start)),
    end: recurring.end
      ? fromNoonUTC(new Date(recurring.end))
      : undefined,
    isActive: recurring.isActive,
  };
}

export function EditRecurringForm({
  recurring,
}: {
  recurring: RecurringWithProduct;
}) {
  type EditRecurringFormValues = Omit<UpdateRecurringDTO, "recurringId"> & {
    product: NonNullable<UpdateRecurringDTO["product"]>;
    price: NonNullable<UpdateRecurringDTO["price"]>;
    interval: NonNullable<UpdateRecurringDTO["interval"]>;
    type: NonNullable<UpdateRecurringDTO["type"]>;
    start: NonNullable<UpdateRecurringDTO["start"]>;
    isActive: NonNullable<UpdateRecurringDTO["isActive"]>;
    end?: UpdateRecurringDTO["end"];
    store?: UpdateRecurringDTO["store"];
  };

  const {
    data: [productError, productsResult],
    error: loadError,
  } = useSuspenseQuery(productQueries.getProductsOptions());

  const products = productsResult ?? [];

  const [startDateOpen, setStartDateOpen] = useState(false);
  const [endDateOpen, setEndDateOpen] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  // ProductSelect keeps its own selection; remount it when the form resets.
  const [productSelectKey, setProductSelectKey] = useState(0);

  const {
    register,
    reset,
    handleSubmit,
    control,
    setValue,
    watch,
    formState: { errors, isDirty },
  } = useForm<EditRecurringFormValues>({
    mode: "onBlur",
    resolver: zodResolver(
      updateRecurringSchema.omit({ recurringId: true }).required({
        product: true,
        price: true,
        interval: true,
        type: true,
        start: true,
        isActive: true,
      }),
    ),
    defaultValues: toFormValues(recurring),
  });

  // After a save the cache holds the new version: make it the saved state.
  useEffect(() => {
    reset(toFormValues(recurring));
    setProductSelectKey((key) => key + 1);
  }, [recurring, reset]);

  function discardChanges() {
    reset(toFormValues(recurring));
    setProductSelectKey((key) => key + 1);
    setSubmitError(null);
  }

  const startDate = watch("start");
  const endDate = watch("end");

  const mutation = recurringMutations.updateRecurring();

  const onSubmit = handleSubmit((data) => {
    setSubmitError(null);
    mutation.mutate(
      {
        ...data,
        recurringId: recurring.id,
        start: normalizeToNoonUTC(data.start),
        end: data.end && normalizeToNoonUTC(data.end),
      },
      {
        onSuccess: (res) => {
          const [error] = res;
          if (error) {
            let message: string;
            const reason = error.reason;
            switch (reason) {
              case "RECURRING_NOT_FOUND":
                message = "Recurring transaction not found";
                break;
              case "RECURRING_UNAUTHORIZED":
                message = "You do not have permission to update this";
                break;
              case "RECURRING_UPDATE_FAILED":
              case "RECURRING_DB_ERROR":
                message = "Failed to update. Please try again!";
                break;
              case "PRODUCT_NOT_FOUND":
                message = "The selected product could not be found";
                break;
              case "PRODUCT_UNAUTHORIZED":
                message =
                  "You do not have permission to use the selected product";
                break;
              case "PRODUCT_DB_ERROR":
              case "UNEXPECTED_DB_ERROR":
                message =
                  "Failed to load the selected product. Please try again!";
                break;
              case "PRODUCT_NOT_RETURNED":
                message =
                  "Failed to create the selected product. Please try again!";
                break;
              case "TAG_NOT_FOUND":
              case "TAG_UNATHORIZED":
              case "TAG_DB_ERROR":
                message =
                  "Could not use the selected tags. Check them and try again.";
                break;
              default:
                message = `Unexpected error: ${reason satisfies never}. Please try again!`;
            }
            setSubmitError(message);
            toast.error(message);
          } else {
            toast.success("Recurring transaction updated!");
          }
        },
        onError: () => {
          setSubmitError(
            "Recurring transaction could not be saved. Check your connection and try again.",
          );
        },
      },
    );
  });

  function handleProductSelect(product: Product) {
    if (product.id.length === 0) {
      setValue(
        "product",
        { id: null, name: product.name },
        { shouldDirty: true },
      );
    } else {
      setValue(
        "product",
        { id: product.id, name: product.name },
        { shouldDirty: true },
      );
    }
  }

  if (productError || loadError) return <UnexpectedError />;
  return (
    <FormCard onSubmit={onSubmit}>
      <FormSection title="Transaction details" icon={Receipt}>
        <Controller
          name="type"
          control={control}
          render={({ field }) => (
            <EntryTypeButtons value={field.value} onChange={field.onChange} />
          )}
        />
        <FormRow>
          <FormField>
            <FormFieldLabel required>Product</FormFieldLabel>
            <ProductSelect
              key={productSelectKey}
              products={products}
              defaultValue={recurring.products?.name}
              onValueChange={handleProductSelect}
            />
            <FormFieldError>
              {errors.product?.id?.message ?? errors.product?.name?.message}
            </FormFieldError>
          </FormField>
          <FormField>
            <FormFieldLabel required htmlFor="recurring-price">Price</FormFieldLabel>
            <Input
              id="recurring-price"
              aria-invalid={!!errors.price}
              {...register("price")}
              inputMode="decimal"
              placeholder="9.99"
            />
            <FormFieldError>{errors.price?.message}</FormFieldError>
          </FormField>
        </FormRow>
        <FormField>
          <FormFieldLabel htmlFor="recurring-store">
            Store
          </FormFieldLabel>
          <Input
            id="recurring-store"
            aria-invalid={!!errors.store}
            {...register("store")}
            placeholder="Defaults to the product name"
          />

          <FormFieldError>{errors.store?.message}</FormFieldError>
        </FormField>
      </FormSection>
      <FormSection title="Schedule" icon={CalendarDays}>
        <FormField>
          <FormFieldLabel required>Interval</FormFieldLabel>
          <Controller
            name="interval"
            control={control}
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select interval" />
                </SelectTrigger>
                <SelectContent>
                  {recurringIntervals.map((interval) => (
                    <SelectItem key={interval} value={interval}>
                      {interval.charAt(0).toUpperCase() + interval.slice(1)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          <FormFieldError>{errors.interval?.message}</FormFieldError>
        </FormField>
        <FormRow>
          <FormField>
            <FormFieldLabel required htmlFor="recurring-start">
              Start date
            </FormFieldLabel>
            <Popover open={startDateOpen} onOpenChange={setStartDateOpen}>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  id="recurring-start"
                  data-empty={!startDate}
                  className="w-full justify-between text-left font-normal data-[empty=true]:text-muted-foreground"
                >
                  {startDate ? (
                    format(startDate, "PPP")
                  ) : (
                    <span>Pick a date</span>
                  )}
                  <ChevronDownIcon className="size-3.5" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={startDate}
                  onSelect={(date) => {
                    setValue(
                      "start",
                      date ?? new Date(),
                      {
                        shouldDirty: true,
                      },
                    );
                    setStartDateOpen(false);
                  }}
                  defaultMonth={startDate}
                />
              </PopoverContent>
            </Popover>
            <FormFieldError>{errors.start?.message}</FormFieldError>
          </FormField>
          <FormField>
            <FormFieldLabel htmlFor="recurring-end">
              End date
            </FormFieldLabel>
            <Popover open={endDateOpen} onOpenChange={setEndDateOpen}>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  id="recurring-end"
                  data-empty={!endDate}
                  className="w-full justify-between text-left font-normal data-[empty=true]:text-muted-foreground"
                >
                  {endDate ? format(endDate, "PPP") : <span>Pick a date</span>}
                  <ChevronDownIcon className="size-3.5" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <div className="flex flex-col">
                  <Calendar
                    mode="single"
                    selected={endDate ?? undefined}
                    onSelect={(date) => {
                      setValue("end", date ?? null, {
                        shouldDirty: true,
                      });
                      setEndDateOpen(false);
                    }}
                    defaultMonth={endDate || new Date()}
                  />
                  <div className="border-t p-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="w-full"
                      onClick={() => {
                        setValue("end", null, {
                          shouldDirty: true,
                        });
                        setEndDateOpen(false);
                      }}
                    >
                      Clear end date
                    </Button>
                  </div>
                </div>
              </PopoverContent>
            </Popover>
            <FormFieldError>{errors.end?.message}</FormFieldError>
          </FormField>
        </FormRow>
        <SchedulePreview
          start={startDate}
          end={endDate}
          interval={watch("interval")}
          active={watch("isActive")}
        />
        <Controller
          name="isActive"
          control={control}
          render={({ field }) => (
            <RecurringStatusSwitch
              checked={field.value ?? true}
              onCheckedChange={field.onChange}
            />
          )}
        />
      </FormSection>
      <FormFooter>
        <FormActions
          cancelDisabled={!isDirty}
          pending={mutation.isPending}
          disabled={!isDirty}
          onCancel={discardChanges}
          cancelLabel="Discard"
          error={submitError}
        >
          Save changes
        </FormActions>
      </FormFooter>
    </FormCard>
  );
}
