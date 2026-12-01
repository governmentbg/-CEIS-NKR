"use client";

import { useId } from "react";

import { formValidationService } from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import type { ResultError } from "@/building-blocks/domain/result";
import { useFieldError } from "@/components/forms/form-error-context";
import { Checkbox } from "@/components/ui/checkbox";
import {
    Field,
    FieldContent,
    FieldDescription,
    FieldError,
    FieldLabel,
} from "@/components/ui/field";

type NkrCheckboxProps = Omit<
    React.ComponentProps<typeof Checkbox>,
    "aria-invalid" | "aria-describedby"
> & {
    label?: React.ReactNode;
    description?: React.ReactNode;
    resultError?: ResultError | null;
    invalid?: boolean;
    // Visual `*` only. Defaults to `required`. Decouple to mark a field as
    // expected while still allowing draft saves (validation enforced elsewhere).
    showRequiredMark?: boolean;
};

function NkrCheckbox({
    id,
    label,
    description,
    resultError,
    invalid,
    disabled,
    name,
    required,
    showRequiredMark = required,
    className,
    ...props
}: NkrCheckboxProps) {
    const t = useTranslator();
    const generatedId = useId();
    const checkboxId = id ?? generatedId;
    const descriptionId = `${checkboxId}-description`;
    const errorId = `${checkboxId}-error`;

    const resolvedError = useFieldError(resultError);
    const error = formValidationService.getFieldValidationError(
        resolvedError,
        name,
        t,
    );
    const hasError = Boolean(error);
    const isInvalid = hasError || Boolean(invalid);
    const hasContent = Boolean(label || description || hasError);

    return (
        <Field
            orientation="horizontal"
            data-invalid={isInvalid || undefined}
            data-disabled={disabled || undefined}
        >
            <Checkbox
                id={checkboxId}
                aria-invalid={isInvalid || undefined}
                aria-describedby={
                    [description && descriptionId, hasError && errorId]
                        .filter(Boolean)
                        .join(" ") || undefined
                }
                disabled={disabled}
                name={name}
                required={required}
                className={className}
                {...props}
            />
            {hasContent && (
                <FieldContent className="min-h-6">
                    {label && (
                        <FieldLabel
                            className="min-h-6"
                            htmlFor={checkboxId}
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
                    {description && (
                        <FieldDescription id={descriptionId}>
                            {description}
                        </FieldDescription>
                    )}
                    {hasError && <FieldError id={errorId}>{error}</FieldError>}
                </FieldContent>
            )}
        </Field>
    );
}

export type { NkrCheckboxProps };
export { NkrCheckbox };
