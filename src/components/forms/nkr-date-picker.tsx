"use client";

import { IconCalendar, IconX } from "@tabler/icons-react";
import * as React from "react";
import type { DateRange, OnSelectHandler } from "react-day-picker";
import { bg, enUS } from "react-day-picker/locale";

import { formatDate } from "@/building-blocks/application/format";
import { formValidationService } from "@/building-blocks/application/forms";
import {
    type Keyword,
    str,
    useLocale,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import {
    formatIsoCalendarDate,
    toCalendarDate,
} from "@/building-blocks/domain/calendar-date";
import type { CultureType } from "@/building-blocks/domain/culture-type";
import type { ResultError } from "@/building-blocks/domain/result";
import { useFieldError } from "@/components/forms/form-error-context";
import { cn } from "@/components/lib/utils";
import { Calendar } from "@/components/ui/calendar";
import {
    Field,
    FieldDescription,
    FieldError,
    FieldLabel,
} from "@/components/ui/field";
import { inputClassName } from "@/components/ui/input";
import { InputGroupButton } from "@/components/ui/input-group";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";

type NkrDatePickerCalendarProps = Omit<
    React.ComponentProps<typeof Calendar>,
    "mode" | "onSelect" | "required" | "selected"
>;

// Turns the calendar caption into month/year dropdowns bounded to this range,
// instead of the default prev/next-only browsing.
type NkrDatePickerYearRange = {
    fromYear: number;
    toYear: number;
};

type NkrDatePickerProps = {
    id?: string;
    name?: string;
    label?: Keyword;
    // Pre-rendered label for callers whose text is not a translation keyword
    // (e.g. dynamic field names); takes precedence over `label` when set.
    labelNode?: React.ReactNode;
    description?: React.ReactNode;
    resultError?: ResultError | null;
    value?: Date | null;
    defaultValue?: Date | null;
    onValueChange?: (date: Date | undefined) => void;
    // The first and last days that can be picked, as calendar dates like the
    // value; the calendar's own `disabled` would read them in the browser's
    // zone and could shift them by a day.
    minDate?: Date | null;
    maxDate?: Date | null;
    placeholder?: React.ReactNode;
    disabled?: boolean;
    required?: boolean;
    // Visual `*` only. Defaults to `required`. Decouple to mark a field as
    // expected while still allowing draft saves (validation enforced elsewhere).
    showRequiredMark?: boolean;
    // Forces the invalid styling on (red border/label) when the error lives on a
    // parent field rather than this picker's own name — e.g. a composite picker
    // that owns the error message but delegates the date UI to this component.
    invalid?: boolean;
    // Id of an error element owned by a parent field, so the trigger points at
    // the message that describes it even though it does not render that message.
    describedBy?: string;
    triggerClassName?: string;
    contentClassName?: string;
    calendarProps?: NkrDatePickerCalendarProps;
    yearRange?: NkrDatePickerYearRange;
    // Shows a clear button while a date is selected; the caller resets a
    // controlled value in this callback.
    onClear?: () => void;
};

type NkrDateRangePickerCalendarProps = Omit<
    React.ComponentProps<typeof Calendar>,
    "mode" | "onSelect" | "required" | "selected"
>;

type NkrDateRangePickerProps = {
    id?: string;
    name?: string;
    label?: Keyword;
    // Pre-rendered label for callers whose text is not a translation keyword
    // (e.g. dynamic field names); takes precedence over `label` when set.
    labelNode?: React.ReactNode;
    description?: React.ReactNode;
    resultError?: ResultError | null;
    value?: DateRange | null;
    defaultValue?: DateRange | null;
    onValueChange?: (dateRange: DateRange | undefined) => void;
    placeholder?: React.ReactNode;
    disabled?: boolean;
    required?: boolean;
    // Visual `*` only. Defaults to `required`. Decouple to mark a field as
    // expected while still allowing draft saves (validation enforced elsewhere).
    showRequiredMark?: boolean;
    triggerClassName?: string;
    contentClassName?: string;
    calendarProps?: NkrDateRangePickerCalendarProps;
};

function NkrDatePicker({
    id,
    name,
    label,
    labelNode,
    description,
    resultError,
    value,
    defaultValue,
    onValueChange,
    minDate,
    maxDate,
    placeholder,
    disabled,
    required,
    showRequiredMark = required,
    invalid,
    describedBy,
    triggerClassName,
    contentClassName,
    calendarProps,
    yearRange,
    onClear,
}: NkrDatePickerProps) {
    const t = useTranslator();
    const locale = useLocale();
    const generatedId = React.useId();
    const triggerId = id ?? generatedId;
    const labelId = `${triggerId}-label`;
    const valueId = `${triggerId}-value`;
    const descriptionId = `${triggerId}-description`;
    const errorId = `${triggerId}-error`;
    const [open, setOpen] = React.useState(false);
    const [uncontrolledValue, setUncontrolledValue] = React.useState<
        Date | undefined
    >(defaultValue ?? undefined);

    const isControlled = value !== undefined;
    const selectedDate = isControlled
        ? (value ?? undefined)
        : uncontrolledValue;
    const selectedPickerDay = selectedDate
        ? toPickerDay(selectedDate)
        : undefined;
    const hiddenValue = selectedDate ? formatIsoCalendarDate(selectedDate) : "";
    const displayValue = selectedDate ? formatDate(selectedDate) : null;
    const calendarLocale = getCalendarLocale(locale);
    const placeholderText = placeholder ?? t(str.core.datePicker.placeholder);
    const labelContent = labelNode ?? (label ? t(label) : null);
    const yearRangeCalendarProps = getYearRangeCalendarProps(yearRange);
    const boundsCalendarProps = getBoundsCalendarProps(
        calendarProps?.disabled,
        minDate,
        maxDate,
    );

    const resolvedError = useFieldError(resultError);
    const error = formValidationService.getFieldValidationError(
        resolvedError,
        name,
        t,
    );
    const hasError = Boolean(error) || Boolean(invalid);
    const showClear =
        onClear !== undefined && !disabled && selectedDate !== undefined;

    const handleSelect: OnSelectHandler<Date | undefined> = (pickerDay) => {
        const date = pickerDay ? fromPickerDay(pickerDay) : undefined;

        if (!isControlled) {
            setUncontrolledValue(date);
        }

        onValueChange?.(date);

        if (date) {
            setOpen(false);
        }
    };

    const handleClear = () => {
        if (!isControlled) {
            setUncontrolledValue(undefined);
        }

        onClear?.();
        document.getElementById(triggerId)?.focus();
    };

    return (
        <Field
            data-disabled={disabled || undefined}
            data-invalid={hasError || undefined}
        >
            {labelContent && (
                <FieldLabel
                    id={labelId}
                    htmlFor={triggerId}
                    showRequiredMark={showRequiredMark}
                    requiredLabel={
                        required || showRequiredMark
                            ? t(str.core.field.required)
                            : undefined
                    }
                >
                    {labelContent}
                </FieldLabel>
            )}
            {name && (
                <input
                    type="hidden"
                    name={name}
                    value={hiddenValue}
                    disabled={disabled}
                />
            )}
            <div className="relative">
                <Popover
                    open={open}
                    onOpenChange={(nextOpen) => setOpen(nextOpen)}
                >
                    <PopoverTrigger
                        render={
                            <button
                                id={triggerId}
                                type="button"
                                aria-describedby={
                                    [
                                        description && descriptionId,
                                        error && errorId,
                                        describedBy,
                                    ]
                                        .filter(Boolean)
                                        .join(" ") || undefined
                                }
                                aria-invalid={hasError || undefined}
                                aria-label={
                                    labelContent
                                        ? undefined
                                        : t(str.core.datePicker.selectDate)
                                }
                                // `<label for>` cannot name a <button>, so the
                                // visible label is attached by reference instead,
                                // followed by the button's own visible text so the
                                // name contains what is on screen (WCAG 2.5.3).
                                aria-labelledby={
                                    labelContent
                                        ? `${labelId} ${valueId}`
                                        : undefined
                                }
                                data-has-value={selectedDate ? true : undefined}
                                data-required={required || undefined}
                                disabled={disabled}
                                className={cn(
                                    inputClassName,
                                    "flex items-center justify-between gap-2 text-left font-normal not-placeholder-shown:bg-transparent data-[has-value=true]:bg-blue-50 disabled:data-[has-value=true]:bg-blacks-50",
                                    !selectedDate && "text-blacks-600",
                                    showClear && "pr-8",
                                    triggerClassName,
                                )}
                            />
                        }
                    >
                        <span id={valueId} className="min-w-0 truncate">
                            {displayValue ?? placeholderText}
                        </span>
                        {!showClear && (
                            <IconCalendar
                                aria-hidden="true"
                                className="size-4 shrink-0 text-blue-900"
                            />
                        )}
                    </PopoverTrigger>
                    <PopoverContent
                        align="start"
                        className={cn("w-auto p-0", contentClassName)}
                    >
                        <Calendar
                            mode="single"
                            selected={selectedPickerDay}
                            defaultMonth={selectedPickerDay}
                            onSelect={handleSelect}
                            locale={calendarLocale}
                            {...calendarProps}
                            {...boundsCalendarProps}
                            {...yearRangeCalendarProps}
                        />
                    </PopoverContent>
                </Popover>
                {showClear && (
                    <InputGroupButton
                        emphasis="tertiary"
                        size="icon-xs"
                        aria-label={t(str.core.field.clearValue)}
                        className="absolute top-1/2 right-1.5 -translate-y-1/2"
                        onClick={handleClear}
                    >
                        <IconX
                            aria-hidden="true"
                            className="pointer-events-none"
                        />
                    </InputGroupButton>
                )}
            </div>
            {description && (
                <FieldDescription id={descriptionId}>
                    {description}
                </FieldDescription>
            )}
            {error && <FieldError id={errorId}>{error}</FieldError>}
        </Field>
    );
}

function NkrDateRangePicker({
    id,
    name,
    label,
    labelNode,
    description,
    resultError,
    value,
    defaultValue,
    onValueChange,
    placeholder,
    disabled,
    required,
    showRequiredMark = required,
    triggerClassName,
    contentClassName,
    calendarProps,
}: NkrDateRangePickerProps) {
    const t = useTranslator();
    const locale = useLocale();
    const generatedId = React.useId();
    const triggerId = id ?? generatedId;
    const labelId = `${triggerId}-label`;
    const valueId = `${triggerId}-value`;
    const descriptionId = `${triggerId}-description`;
    const errorId = `${triggerId}-error`;
    const [open, setOpen] = React.useState(false);
    const [uncontrolledValue, setUncontrolledValue] = React.useState<
        DateRange | undefined
    >(defaultValue ?? undefined);

    const isControlled = value !== undefined;
    const selectedRange = isControlled
        ? (value ?? undefined)
        : uncontrolledValue;
    const hasSelectedRange = Boolean(selectedRange?.from || selectedRange?.to);
    const selectedPickerRange = selectedRange
        ? mapDateRange(selectedRange, toPickerDay)
        : undefined;
    const hiddenValue = selectedRange
        ? formatDateRangeValue(selectedRange)
        : "";
    const displayValue = selectedRange
        ? formatDisplayDateRange(selectedRange)
        : null;
    const calendarLocale = getCalendarLocale(locale);
    const placeholderText = placeholder ?? t(str.core.datePicker.placeholder);
    const labelContent = labelNode ?? (label ? t(label) : null);

    const resolvedError = useFieldError(resultError);
    const error = formValidationService.getFieldValidationError(
        resolvedError,
        name,
        t,
    );
    const hasError = Boolean(error);

    const handleSelect: OnSelectHandler<DateRange | undefined> = (
        pickerRange,
    ) => {
        const dateRange = pickerRange
            ? mapDateRange(pickerRange, fromPickerDay)
            : undefined;

        if (!isControlled) {
            setUncontrolledValue(dateRange);
        }

        onValueChange?.(dateRange);
    };

    return (
        <Field
            data-disabled={disabled || undefined}
            data-invalid={hasError || undefined}
        >
            {labelContent && (
                <FieldLabel
                    id={labelId}
                    htmlFor={triggerId}
                    showRequiredMark={showRequiredMark}
                    requiredLabel={
                        required || showRequiredMark
                            ? t(str.core.field.required)
                            : undefined
                    }
                >
                    {labelContent}
                </FieldLabel>
            )}
            {name && (
                <input
                    type="hidden"
                    name={name}
                    value={hiddenValue}
                    disabled={disabled}
                />
            )}
            <Popover open={open} onOpenChange={(nextOpen) => setOpen(nextOpen)}>
                <PopoverTrigger
                    render={
                        <button
                            id={triggerId}
                            type="button"
                            aria-describedby={
                                [
                                    description && descriptionId,
                                    hasError && errorId,
                                ]
                                    .filter(Boolean)
                                    .join(" ") || undefined
                            }
                            aria-invalid={hasError || undefined}
                            // `<label for>` cannot name a <button>, so the
                            // visible label is attached by reference instead,
                            // followed by the button's own visible text so the
                            // name contains what is on screen (WCAG 2.5.3).
                            aria-labelledby={
                                labelContent
                                    ? `${labelId} ${valueId}`
                                    : undefined
                            }
                            aria-label={
                                labelContent
                                    ? undefined
                                    : t(str.core.datePicker.selectDate)
                            }
                            data-has-value={hasSelectedRange || undefined}
                            data-required={required || undefined}
                            disabled={disabled}
                            className={cn(
                                inputClassName,
                                "flex items-center justify-between gap-2 text-left font-normal not-placeholder-shown:bg-transparent data-[has-value=true]:bg-blue-50 disabled:data-[has-value=true]:bg-blacks-50",
                                !hasSelectedRange && "text-blacks-600",
                                triggerClassName,
                            )}
                        />
                    }
                >
                    <span id={valueId} className="min-w-0 truncate">
                        {displayValue ?? placeholderText}
                    </span>
                    <IconCalendar
                        aria-hidden="true"
                        className="size-4 shrink-0 text-blue-900"
                    />
                </PopoverTrigger>
                <PopoverContent
                    align="start"
                    className={cn("w-auto p-0", contentClassName)}
                >
                    <Calendar
                        mode="range"
                        selected={selectedPickerRange}
                        defaultMonth={selectedPickerRange?.from}
                        onSelect={handleSelect}
                        numberOfMonths={2}
                        locale={calendarLocale}
                        {...calendarProps}
                    />
                </PopoverContent>
            </Popover>
            {description && (
                <FieldDescription id={descriptionId}>
                    {description}
                </FieldDescription>
            )}
            {error && <FieldError id={errorId}>{error}</FieldError>}
        </Field>
    );
}

// The values are calendar dates (UTC midnight of a Bulgarian day, see
// `calendar-date.ts`), while DayPicker works in the browser's own zone, so a
// value crosses into and out of the calendar by its year, month and day alone.
// Reading a value by its Bulgarian day also keeps an older Sofia-midnight
// instant on the day it was entered for.
function toPickerDay(date: Date): Date {
    const calendarDate = toCalendarDate(date);

    return new Date(
        calendarDate.getUTCFullYear(),
        calendarDate.getUTCMonth(),
        calendarDate.getUTCDate(),
    );
}

function fromPickerDay(pickerDay: Date): Date {
    return new Date(
        Date.UTC(
            pickerDay.getFullYear(),
            pickerDay.getMonth(),
            pickerDay.getDate(),
        ),
    );
}

function mapDateRange(
    dateRange: DateRange,
    mapDate: (date: Date) => Date,
): DateRange {
    return {
        from: dateRange.from ? mapDate(dateRange.from) : undefined,
        to: dateRange.to ? mapDate(dateRange.to) : undefined,
    };
}

function getCalendarLocale(locale: CultureType) {
    return locale === "bg" ? bg : enUS;
}

// The bounds join the days a caller already disables rather than replacing
// them, so a day either rule blocks stays unselectable.
function getBoundsCalendarProps(
    disabled: NkrDatePickerCalendarProps["disabled"],
    minDate: Date | null | undefined,
    maxDate: Date | null | undefined,
): Pick<NkrDatePickerCalendarProps, "disabled"> {
    const bounds = [
        ...(minDate ? [{ before: toPickerDay(minDate) }] : []),
        ...(maxDate ? [{ after: toPickerDay(maxDate) }] : []),
    ];

    if (bounds.length === 0) {
        return {};
    }

    const callerMatchers = disabled === undefined ? [] : [disabled].flat();

    return { disabled: [...callerMatchers, ...bounds] };
}

function getYearRangeCalendarProps(
    yearRange: NkrDatePickerYearRange | undefined,
): Pick<
    React.ComponentProps<typeof Calendar>,
    "captionLayout" | "startMonth" | "endMonth"
> {
    if (!yearRange) {
        return {};
    }

    return {
        captionLayout: "dropdown",
        startMonth: new Date(yearRange.fromYear, 0, 1),
        endMonth: new Date(yearRange.toYear, 11, 1),
    };
}

function formatDateRangeValue(dateRange: DateRange): string {
    const from = dateRange.from ? formatIsoCalendarDate(dateRange.from) : "";
    const to = dateRange.to ? formatIsoCalendarDate(dateRange.to) : "";

    return `from: ${from} | to: ${to}`;
}

function formatDisplayDateRange(dateRange: DateRange): string {
    if (dateRange.from && dateRange.to) {
        return `${formatDate(dateRange.from)} - ${formatDate(dateRange.to)}`;
    }

    if (dateRange.from) {
        return formatDate(dateRange.from);
    }

    if (dateRange.to) {
        return formatDate(dateRange.to);
    }

    return "";
}

export type {
    NkrDatePickerCalendarProps,
    NkrDatePickerProps,
    NkrDatePickerYearRange,
    NkrDateRangePickerCalendarProps,
    NkrDateRangePickerProps,
};
export { NkrDatePicker, NkrDateRangePicker };
