"use client";

import type { Select as SelectPrimitive } from "@base-ui/react/select";
import { IconX } from "@tabler/icons-react";
import { Fragment, useId } from "react";

import { formValidationService } from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import type { ResultError } from "@/building-blocks/domain/result";
import { useFieldError } from "@/components/forms/form-error-context";
import { cn } from "@/components/lib/utils";
import {
    Field,
    FieldDescription,
    FieldError,
    FieldLabel,
} from "@/components/ui/field";
import { InputGroupButton } from "@/components/ui/input-group";
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectSeparator,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";

type NkrSelectOption = {
    readonly disabled?: boolean;
    readonly label: React.ReactNode;
    readonly value: string;
};

type NkrSelectOptionGroup = {
    readonly id: string;
    readonly label: React.ReactNode;
    readonly options: ReadonlyArray<NkrSelectOption>;
};

type NkrSelectItem = NkrSelectOption | NkrSelectOptionGroup;

type NkrSelectProps = Omit<SelectPrimitive.Root.Props<string>, "children"> & {
    label?: React.ReactNode;
    description?: React.ReactNode;
    name?: string;
    placeholder?: React.ReactNode;
    options: ReadonlyArray<NkrSelectItem>;
    required?: boolean;
    // Visual `*` only. Defaults to `required`. Decouple to mark a field as
    // expected while still allowing draft saves (validation enforced elsewhere).
    showRequiredMark?: boolean;
    resultError?: ResultError | null;
    triggerClassName?: string;
    // Shows a clear button while a controlled `value` is selected; the caller
    // resets the value in this callback.
    onClear?: () => void;
};

function NkrSelect({
    id,
    label,
    description,
    resultError,
    name,
    placeholder,
    options,
    required,
    showRequiredMark = required,
    triggerClassName,
    value,
    disabled,
    onClear,
    ...props
}: NkrSelectProps) {
    const t = useTranslator();
    const generatedId = useId();
    const triggerId = id ?? generatedId;
    const descriptionId = `${triggerId}-description`;
    const errorId = `${triggerId}-error`;
    const showClear =
        onClear !== undefined && !disabled && value != null && value !== "";

    const handleClear = () => {
        onClear?.();
        document.getElementById(triggerId)?.focus();
    };

    const flatOptions = options.flatMap((item) =>
        isOptionGroup(item) ? item.options : [item],
    );

    const resolvedError = useFieldError(resultError);
    const error = formValidationService.getFieldValidationError(
        resolvedError,
        name,
        t,
    );
    const hasError = Boolean(error);

    return (
        <Field data-invalid={hasError || undefined}>
            {label && (
                <FieldLabel
                    htmlFor={triggerId}
                    showRequiredMark={showRequiredMark}
                    requiredLabel={
                        showRequiredMark && !required
                            ? t(str.core.field.required)
                            : undefined
                    }
                >
                    {label}
                </FieldLabel>
            )}
            <Select
                items={flatOptions}
                name={name}
                required={required}
                value={value}
                disabled={disabled}
                {...props}
            >
                <div className="relative">
                    <SelectTrigger
                        id={triggerId}
                        aria-invalid={hasError || undefined}
                        aria-describedby={
                            [description && descriptionId, hasError && errorId]
                                .filter(Boolean)
                                .join(" ") || undefined
                        }
                        showIcon={!showClear}
                        className={cn(showClear && "pr-8", triggerClassName)}
                    >
                        <SelectValue placeholder={placeholder} />
                    </SelectTrigger>
                    {showClear && (
                        <InputGroupButton
                            emphasis="tertiary"
                            size="icon-xs"
                            aria-label={t(str.core.field.clearValue)}
                            className="absolute top-1/2 right-1.5 -translate-y-1/2"
                            onClick={handleClear}
                        >
                            <IconX className="pointer-events-none" />
                        </InputGroupButton>
                    )}
                </div>
                <SelectContent alignItemWithTrigger={false}>
                    {options.map((item, index) =>
                        isOptionGroup(item) ? (
                            <Fragment key={item.id}>
                                {index > 0 && <SelectSeparator />}
                                <SelectGroup>
                                    <SelectLabel>{item.label}</SelectLabel>
                                    {item.options.map(renderOption)}
                                </SelectGroup>
                            </Fragment>
                        ) : (
                            renderOption(item)
                        ),
                    )}
                </SelectContent>
            </Select>
            {description && (
                <FieldDescription id={descriptionId}>
                    {description}
                </FieldDescription>
            )}
            {hasError && <FieldError id={errorId}>{error}</FieldError>}
        </Field>
    );
}

function isOptionGroup(item: NkrSelectItem): item is NkrSelectOptionGroup {
    return "options" in item;
}

function renderOption(option: NkrSelectOption) {
    return (
        <SelectItem
            key={option.value}
            value={option.value}
            disabled={option.disabled}
        >
            {option.label}
        </SelectItem>
    );
}

export type {
    NkrSelectItem,
    NkrSelectOption,
    NkrSelectOptionGroup,
    NkrSelectProps,
};
export { NkrSelect };
