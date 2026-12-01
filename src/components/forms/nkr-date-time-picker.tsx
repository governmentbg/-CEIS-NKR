"use client";

import { TZDate } from "@date-fns/tz";
import * as React from "react";

import { registryTimeZone } from "@/building-blocks/application/format";
import { formValidationService } from "@/building-blocks/application/forms";
import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { toCalendarDate } from "@/building-blocks/domain/calendar-date";
import type { ResultError } from "@/building-blocks/domain/result";
import { useFieldError } from "@/components/forms/form-error-context";
import {
    NkrDatePicker,
    type NkrDatePickerCalendarProps,
    type NkrDatePickerYearRange,
} from "@/components/forms/nkr-date-picker";
import { NkrTimeInput } from "@/components/forms/nkr-time-input";
import { cn } from "@/components/lib/utils";
import { FieldError } from "@/components/ui/field";

type NkrDateTimePickerProps = {
    id?: string;
    name?: string;
    dateLabel?: Keyword;
    timeLabel?: Keyword;
    resultError?: ResultError | null;
    value?: Date | null;
    defaultValue?: Date | null;
    onValueChange?: (date: Date | undefined) => void;
    disabled?: boolean;
    required?: boolean;
    // Visual `*` only. Defaults to `required`. Decouple to mark a field as
    // expected while still allowing draft saves (validation enforced elsewhere).
    showRequiredMark?: boolean;
    className?: string;
    fieldsClassName?: string;
    calendarProps?: NkrDatePickerCalendarProps;
    yearRange?: NkrDatePickerYearRange;
};

function NkrDateTimePicker({
    id,
    name,
    dateLabel,
    timeLabel,
    resultError,
    value,
    defaultValue,
    onValueChange,
    disabled,
    required,
    showRequiredMark = required,
    className,
    fieldsClassName,
    calendarProps,
    yearRange,
}: NkrDateTimePickerProps) {
    const t = useTranslator();
    const generatedId = React.useId();
    const fieldId = id ?? generatedId;
    // The date half owns a distinct id so its own internal error id cannot
    // collide with this composite's, which both halves point at.
    const dateId = `${fieldId}-date`;
    const errorId = `${fieldId}-error`;
    const [uncontrolledDate, setUncontrolledDate] = React.useState<
        Date | undefined
    >(defaultValue ?? undefined);
    const [uncontrolledTime, setUncontrolledTime] = React.useState(
        defaultValue ? formatTimeValue(defaultValue) : "",
    );

    const isControlled = value !== undefined;
    const selectedDate = isControlled ? (value ?? undefined) : uncontrolledDate;
    const controlledTime = value ? formatTimeValue(value) : "";
    const timeValue = isControlled ? controlledTime : uncontrolledTime;

    // The single form value: the picked local date and time as a UTC instant.
    const hiddenValue = selectedDate
        ? combineDateTime(selectedDate, timeValue).toISOString()
        : "";

    const resolvedError = useFieldError(resultError);
    const error = formValidationService.getFieldValidationError(
        resolvedError,
        name,
        t,
    );
    const hasError = Boolean(error);

    const handleDateChange = (date: Date | undefined) => {
        const nextValue = date ? combineDateTime(date, timeValue) : undefined;

        if (!isControlled) {
            setUncontrolledDate(nextValue);
        }

        onValueChange?.(nextValue);
    };

    const handleTimeChange = (nextTime: string) => {
        const nextValue = selectedDate
            ? combineDateTime(selectedDate, nextTime)
            : undefined;

        if (!isControlled) {
            setUncontrolledTime(nextTime);

            if (nextValue) {
                setUncontrolledDate(nextValue);
            }
        }

        if (nextValue) {
            onValueChange?.(nextValue);
        }
    };

    return (
        <div
            className={cn("flex flex-col gap-2", className)}
            data-invalid={hasError || undefined}
        >
            {name && (
                <input
                    type="hidden"
                    name={name}
                    value={hiddenValue}
                    disabled={disabled}
                />
            )}
            <div className={cn("grid gap-3 sm:grid-cols-2", fieldsClassName)}>
                <NkrDatePicker
                    id={dateId}
                    label={dateLabel}
                    value={selectedDate ?? null}
                    onValueChange={handleDateChange}
                    disabled={disabled}
                    required={required}
                    showRequiredMark={showRequiredMark}
                    invalid={hasError}
                    describedBy={hasError ? errorId : undefined}
                    calendarProps={calendarProps}
                    yearRange={yearRange}
                />
                <NkrTimeInput
                    label={
                        timeLabel
                            ? t(timeLabel)
                            : t(str.core.dateTimePicker.timeLabel)
                    }
                    value={timeValue}
                    onValueChange={handleTimeChange}
                    disabled={disabled}
                    required={required}
                    showRequiredMark={showRequiredMark}
                    invalid={hasError}
                    describedBy={hasError ? errorId : undefined}
                />
            </div>
            {hasError && <FieldError id={errorId}>{error}</FieldError>}
        </div>
    );
}

// Build the instant from the picked calendar day and wall-clock time,
// interpreting both in the registry time zone so the same input maps to the
// same UTC instant regardless of the user's browser time zone. The day is read
// as a Bulgarian calendar day whether it comes from the date half or is the
// instant already held, which the browser's zone could place on another day. A
// plain Date is returned so its toISOString() serializes to canonical UTC ("Z").
function combineDateTime(date: Date, time: string): Date {
    const [hours = 0, minutes = 0, seconds = 0] = time
        .split(":")
        .map((part) => Number(part) || 0);
    const day = toCalendarDate(date);

    const zoned = new TZDate(
        day.getUTCFullYear(),
        day.getUTCMonth(),
        day.getUTCDate(),
        hours,
        minutes,
        seconds,
        registryTimeZone,
    );

    return new Date(zoned.getTime());
}

// Read the wall-clock time of the instant as seen in the registry time zone,
// so the time input always shows the registry-local time.
function formatTimeValue(date: Date): string {
    const zoned = new TZDate(date, registryTimeZone);
    const hours = String(zoned.getHours()).padStart(2, "0");
    const minutes = String(zoned.getMinutes()).padStart(2, "0");
    const seconds = zoned.getSeconds();

    return seconds === 0
        ? `${hours}:${minutes}`
        : `${hours}:${minutes}:${String(seconds).padStart(2, "0")}`;
}

export type { NkrDateTimePickerProps };
export { NkrDateTimePicker };
