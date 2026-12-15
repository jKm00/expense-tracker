import { UnexpectedError } from "@/components/custom/errors/unexpected-error";
import {
  Form,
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
import { recurringMutations } from "../recurring.mutations";
import { createRecurringSchema, CreateRecurringDTO } from "../recurring.dtos";
import { toast } from "sonner";
import { useNavigate } from "@tanstack/react-router";

import { ProductSelect } from "@/components/custom/product-select";
import { RecurringStatusSwitch } from "./recurring-status-switch";
import { Product } from "@/features/products/products.models";
import { recurringIntervals } from "../recurring.models";
import { EntryTypeButtons } from "@/features/transactions/components/entry-type";
import { Receipt, CalendarDays } from "lucide-react";
import { SchedulePreview } from "./schedule-preview";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { ChevronDownIcon } from "lucide-react";
import { useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { productQueries } from "@/features/products/products.queries";
import { normalizeToNoonUTC } from "@/utils/date";

export function NewRecurringForm() {
  const navigate = useNavigate();
  const mutation = recurringMutations.createRecurring();

  const {
    data: [productError, productsResult],
    error: loadError,
  } = useSuspenseQuery(productQueries.getProductsOptions());

  const products = productsResult ?? [];

  const [startDateOpen, setStartDateOpen] = useState(false);
  const [endDateOpen, setEndDateOpen] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    watch,
    formState: { errors },
  } = useForm<CreateRecurringDTO>({
    mode: "onBlur",
    resolver: zodResolver(createRecurringSchema),
    defaultValues: {
      isActive: true,
      type: "expense",
      interval: "monthly",
      start: normalizeToNoonUTC(new Date()),
    },
  });

  const startDate = watch("start");
  const endDate = watch("end");
  const product = watch("product");
  const price = watch("price");
  const canSubmit = Boolean(product && price);

  const onSubmit = handleSubmit((data) => {
    setSubmitError(null);
    mutation.mutate(data, {
      onSuccess: (res) => {
        const [error] = res;
        if (error) {
          let message: string;
          const reason = error.reason;
          switch (reason) {
            case "RECURRING_NOT_RETURNED":
            case "RECURRING_DB_ERROR":
              message =
                "Failed to save recurring transaction. Please try again!";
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
              message = `Unexpected error: ${reason satisfies never}`;
          }
          setSubmitError(message);
          toast.error(message);
        } else {
          navigate({ to: "/dashboard/recurring" });
        }
      },
      onError: () => {
        setSubmitError(
          "Recurring transaction could not be saved. Check your connection and try again.",
        );
      },
    });
  });

  function handleProductSelect(product: Product) {
    if (product.id.length === 0) {
      setValue(
        "product",
        { id: null, name: product.name },
        { shouldDirty: true, shouldValidate: true },
      );
    } else {
      setValue(
        "product",
        { id: product.id, name: product.name },
        { shouldDirty: true, shouldValidate: true },
      );
    }
  }

  if (productError || loadError) return <UnexpectedError />;
  return (
    <Form onSubmit={onSubmit}>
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
            <FormFieldLabel>Product</FormFieldLabel>
            <ProductSelect
              products={products}
              onValueChange={handleProductSelect}
            />
            <FormFieldError>
              {errors.product?.id?.message ?? errors.product?.name?.message}
            </FormFieldError>
          </FormField>
          <FormField>
            <FormFieldLabel htmlFor="recurring-price">Price</FormFieldLabel>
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
          <FormFieldLabel optional htmlFor="recurring-store">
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
          <FormFieldLabel>Interval</FormFieldLabel>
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
            <FormFieldLabel htmlFor="recurring-start">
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
                      date
                        ? normalizeToNoonUTC(date)
                        : normalizeToNoonUTC(new Date()),
                      { shouldDirty: true },
                    );
                    setStartDateOpen(false);
                  }}
                  defaultMonth={new Date()}
                />
              </PopoverContent>
            </Popover>
            <FormFieldError>{errors.start?.message}</FormFieldError>
          </FormField>
          <FormField>
            <FormFieldLabel optional htmlFor="recurring-end">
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
                <Calendar
                  mode="single"
                  selected={endDate}
                  onSelect={(date) => {
                    setValue(
                      "end",
                      date ? normalizeToNoonUTC(date) : undefined,
                      { shouldDirty: true },
                    );
                    setEndDateOpen(false);
                  }}
                  defaultMonth={new Date()}
                />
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
      <FormActions
        pending={mutation.isPending}
        disabled={!canSubmit}
        hint={
          !canSubmit
            ? "Select a product and enter a price to continue."
            : undefined
        }
        onCancel={() => navigate({ to: "/dashboard/recurring" })}
        error={submitError}
      >
        Create recurring transaction
      </FormActions>
    </Form>
  );
}
