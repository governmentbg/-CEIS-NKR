"use client";

import { useId } from "react";

import { formValidationService } from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import type { ResultError } from "@/building-blocks/domain/result";
import { useFieldError } from "@/components/forms/form-error-context";
import { NkrCheckbox } from "@/components/forms/nkr-checkbox";
import {
    FieldDescription,
    FieldError,
    FieldLegend,
    FieldSet,
} from "@/components/ui/field";

type NkrCheckboxGroupOption = {
    value: string;
    label: React.ReactNode;
    description?: React.ReactNode;
    disabled?: boolean;
};

type NkrCheckboxGroupProps = {
    label?: React.ReactNode;
    description?: React.ReactNode;
    resultError?: ResultError | null;
    options: ReadonlyArray<NkrCheckboxGroupOption>;
    values: readonly string[];
    onValuesChange: (values: string[]) => void;
    name?: string;
    disabled?: boolean;
    required?: boolean;
    // Visual `*` only. Defaults to `required`. Decouple to mark a field as
    // expected while still allowing draft saves (validation enforced elsewhere).
    showRequiredMark?: boolean;
};

function NkrCheckboxGroup({
    label,
    description,
    resultError,
    options,
    values,
    onValuesChange,
    name,
    disabled,
    required,
    showRequiredMark = required,
}: NkrCheckboxGroupProps) {
    const t = useTranslator();
    const generatedId = useId();
    const descriptionId = `${generatedId}-description`;
    const errorId = `${generatedId}-error`;

    const resolvedError = useFieldError(resultError);
    const error = formValidationService.getFieldValidationError(
        resolvedError,
        name,
        t,
    );
    const hasError = Boolean(error);

    function handleCheckedChange(value: string, checked: boolean) {
        onValuesChange(
            checked ? [...values, value] : values.filter((v) => v !== value),
        );
    }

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
                        required || showRequiredMark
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
            <div className="flex flex-col gap-1.5" data-slot="checkbox-group">
                {options.map((option) => (
                    <NkrCheckbox
                        key={option.value}
                        checked={values.includes(option.value)}
                        description={option.description}
                        disabled={option.disabled ?? disabled}
                        invalid={hasError}
                        label={option.label}
                        name={name}
                        // The group renders the one error for the whole set and
                        // the fieldset carries the description. An explicit null
                        // opts each box out of the form-level context so the
                        // same message is not repeated once per option.
                        resultError={null}
                        value={option.value}
                        onCheckedChange={(checked) =>
                            handleCheckedChange(option.value, checked)
                        }
                    />
                ))}
            </div>
            {hasError && <FieldError id={errorId}>{error}</FieldError>}
        </FieldSet>
    );
}

export type { NkrCheckboxGroupOption, NkrCheckboxGroupProps };
export { NkrCheckboxGroup };
