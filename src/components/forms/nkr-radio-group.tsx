"use client";

import { IconX } from "@tabler/icons-react";
import { useId } from "react";

import { formValidationService } from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import type { ResultError } from "@/building-blocks/domain/result";
import { useFieldError } from "@/components/forms/form-error-context";
import { NkrRadio } from "@/components/forms/nkr-radio";
import { Button } from "@/components/ui/button";
import {
    FieldDescription,
    FieldError,
    FieldLegend,
    FieldSet,
} from "@/components/ui/field";
import { RadioGroup } from "@/components/ui/radio-group";

type NkrRadioGroupOption = {
    value: string;
    label: React.ReactNode;
    description?: React.ReactNode;
    disabled?: boolean;
};

type NkrRadioGroupProps = {
    label?: React.ReactNode;
    description?: React.ReactNode;
    resultError?: ResultError | null;
    options: ReadonlyArray<NkrRadioGroupOption>;
    value: string | null;
    onValueChange: (value: string) => void;
    name?: string;
    disabled?: boolean;
    required?: boolean;
    // Visual `*` only. Defaults to `required`. Decouple to mark a field as
    // expected while still allowing draft saves (validation enforced elsewhere).
    showRequiredMark?: boolean;
    // Extra classes for the group itself, e.g. to lay short options out inline.
    className?: string;
    // Shows a clear button while an option is selected; the caller resets the
    // value in this callback.
    onClear?: () => void;
};

function NkrRadioGroup({
    label,
    description,
    resultError,
    options,
    value,
    onValueChange,
    name,
    disabled,
    required,
    showRequiredMark = required,
    className,
    onClear,
}: NkrRadioGroupProps) {
    const t = useTranslator();
    const generatedId = useId();
    const descriptionId = `${generatedId}-description`;
    const errorId = `${generatedId}-error`;
    const showClear = onClear !== undefined && !disabled && Boolean(value);

    const resolvedError = useFieldError(resultError);
    const error = formValidationService.getFieldValidationError(
        resolvedError,
        name,
        t,
    );
    const hasError = Boolean(error);

    return (
        <FieldSet
            aria-describedby={
                [description && descriptionId, hasError && errorId]
                    .filter(Boolean)
                    .join(" ") || undefined
            }
            disabled={disabled}
        >
            {label && (
                <FieldLegend
                    className={hasError ? "text-destructive" : undefined}
                    showRequiredMark={showRequiredMark}
                    requiredLabel={
                        showRequiredMark && !required
                            ? t(str.core.field.required)
                            : undefined
                    }
                >
                    {label}
                </FieldLegend>
            )}
            {description && (
                <FieldDescription id={descriptionId}>
                    {description}
                </FieldDescription>
            )}
            <RadioGroup
                aria-invalid={hasError || undefined}
                className={className}
                name={name}
                required={required}
                value={value ?? ""}
                onValueChange={(next) => onValueChange(String(next))}
            >
                {options.map((option) => (
                    <NkrRadio
                        key={option.value}
                        aria-invalid={hasError || undefined}
                        description={option.description}
                        disabled={option.disabled ?? disabled}
                        label={option.label}
                        value={option.value}
                    />
                ))}
            </RadioGroup>
            {showClear && (
                <Button
                    type="button"
                    emphasis="tertiary"
                    size="xs"
                    className="self-start"
                    onClick={onClear}
                >
                    <IconX aria-hidden="true" />
                    {t(str.core.field.clearValue)}
                </Button>
            )}
            {hasError && <FieldError id={errorId}>{error}</FieldError>}
        </FieldSet>
    );
}

export type { NkrRadioGroupOption, NkrRadioGroupProps };
export { NkrRadioGroup };
