"use client";

import { useId } from "react";

import { formValidationService } from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import type { ResultError } from "@/building-blocks/domain/result";
import { useFieldError } from "@/components/forms/form-error-context";
import { NkrCharacterCountRow } from "@/components/forms/nkr-character-count";
import {
    Field,
    FieldDescription,
    FieldError,
    FieldLabel,
} from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";

type NkrTextareaProps = Omit<
    React.ComponentProps<typeof Textarea>,
    "aria-invalid" | "aria-describedby"
> & {
    label?: React.ReactNode;
    description?: React.ReactNode;
    resultError?: ResultError | null;
    // Visual `*` only. Defaults to `required`. Decouple to mark a field as
    // expected while still allowing draft saves (validation enforced elsewhere).
    showRequiredMark?: boolean;
    // Shows a `current/limit` counter under the textarea. Counted, not
    // enforced: text over the limit stays in the field for the user to shorten
    // instead of being cut silently, and the server-side validation is what
    // rejects it.
    characterLimit?: number;
};

function NkrTextarea({
    id,
    label,
    description,
    resultError,
    name,
    required,
    showRequiredMark = required,
    className,
    characterLimit,
    ...props
}: NkrTextareaProps) {
    const t = useTranslator();
    const generatedId = useId();
    const textareaId = id ?? generatedId;
    const descriptionId = `${textareaId}-description`;
    const errorId = `${textareaId}-error`;
    const characterCountId = `${textareaId}-character-count`;
    const countedLimit =
        props.disabled || props.readOnly ? undefined : characterLimit;

    const resolvedError = useFieldError(resultError);
    const error = formValidationService.getFieldValidationError(
        resolvedError,
        name,
        t,
    );
    const hasError = Boolean(error);

    const messages = (
        <>
            {description && (
                <FieldDescription id={descriptionId}>
                    {description}
                </FieldDescription>
            )}
            {hasError && <FieldError id={errorId}>{error}</FieldError>}
        </>
    );

    return (
        <Field data-invalid={hasError || undefined}>
            {label && (
                <FieldLabel
                    htmlFor={textareaId}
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
            <Textarea
                id={textareaId}
                required={required}
                aria-invalid={hasError || undefined}
                aria-describedby={
                    [
                        description && descriptionId,
                        hasError && errorId,
                        countedLimit !== undefined && characterCountId,
                    ]
                        .filter(Boolean)
                        .join(" ") || undefined
                }
                className={className}
                name={name}
                {...props}
            />
            {countedLimit === undefined ? (
                messages
            ) : (
                <NkrCharacterCountRow
                    id={characterCountId}
                    controlId={textareaId}
                    limit={countedLimit}
                    value={props.value}
                    defaultValue={props.defaultValue}
                >
                    {messages}
                </NkrCharacterCountRow>
            )}
        </Field>
    );
}

export type { NkrTextareaProps };
export { NkrTextarea };
