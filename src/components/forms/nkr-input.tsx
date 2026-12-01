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
import { cn, tw } from "@/components/lib/utils";
import {
    Field,
    FieldDescription,
    FieldError,
    FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
    InputGroup,
    InputGroupAddon,
    InputGroupInput,
    InputGroupText,
    inputGroupDisabledClassName,
} from "@/components/ui/input-group";

type NkrTextInputProps = Omit<
    React.ComponentProps<typeof Input>,
    "aria-invalid" | "aria-describedby"
> & {
    label?: React.ReactNode;
    description?: React.ReactNode;
    resultError?: ResultError | null;
    // Visual `*` only. Defaults to `required`. Decouple to mark a field as
    // expected while still allowing draft saves (validation enforced elsewhere).
    showRequiredMark?: boolean;
    // Forces the invalid styling on (red border/label) when the error lives on a
    // parent field rather than this input's own name — e.g. a composite picker
    // that owns the error message but delegates the input UI to this component.
    invalid?: boolean;
    // Id of an error element owned by a parent field, so the input points at the
    // message that describes it even though it does not render that message.
    describedBy?: string;
    // Static, non-editable text attached to the trailing edge of the input.
    endAddon?: React.ReactNode;
    // Shows a `current/limit` counter under the input. Counted, not enforced:
    // text over the limit stays in the field for the user to shorten instead of
    // being cut silently, and the server-side validation is what rejects it.
    characterLimit?: number;
};

function NkrTextInput({
    id,
    label,
    description,
    resultError,
    name,
    required,
    showRequiredMark = required,
    invalid,
    describedBy,
    className,
    endAddon,
    characterLimit,
    ...props
}: NkrTextInputProps) {
    const t = useTranslator();
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const descriptionId = `${inputId}-description`;
    const errorId = `${inputId}-error`;
    const endAddonId = `${inputId}-end-addon`;
    const characterCountId = `${inputId}-character-count`;
    const countedLimit =
        props.disabled || props.readOnly ? undefined : characterLimit;

    const resolvedError = useFieldError(resultError);
    const error = formValidationService.getFieldValidationError(
        resolvedError,
        name,
        t,
    );
    const hasError = Boolean(error) || Boolean(invalid);

    const sharedInputProps = {
        id: inputId,
        required,
        "aria-invalid": hasError || undefined,
        "aria-describedby":
            [
                description && descriptionId,
                error && errorId,
                describedBy,
                endAddon && endAddonId,
                countedLimit !== undefined && characterCountId,
            ]
                .filter(Boolean)
                .join(" ") || undefined,
        name,
        ...props,
    };

    const messages = (
        <>
            {description && (
                <FieldDescription id={descriptionId}>
                    {description}
                </FieldDescription>
            )}
            {error && <FieldError id={errorId}>{error}</FieldError>}
        </>
    );

    return (
        <Field data-invalid={hasError || undefined}>
            {label && (
                <FieldLabel
                    htmlFor={inputId}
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
            {endAddon ? (
                <InputGroup
                    className={cn(
                        tw`h-11 rounded-lg border-blue-500! bg-transparent
                        has-[[data-slot=input-group-control]:not(:placeholder-shown)]:bg-blue-50
                        has-[[data-slot=input-group-control]:focus-visible]:border-blue-500!
                        has-[[data-slot=input-group-control]:focus-visible]:ring-1!
                        has-[[data-slot=input-group-control]:focus-visible]:ring-blue-500!
                        has-[[data-slot][aria-invalid=true]]:border-destructive!
                        has-[[data-slot][aria-invalid=true]]:ring-0!
                        has-[[data-slot][aria-invalid=true]]:ring-destructive!
                        has-[[data-slot][aria-invalid=true]]:has-[[data-slot=input-group-control]:focus-visible]:ring-1!`,
                        inputGroupDisabledClassName,
                    )}
                >
                    <InputGroupInput
                        className={cn(
                            "border-0! bg-transparent! ring-0! not-placeholder-shown:bg-transparent! focus-visible:ring-0!",
                            className,
                        )}
                        {...sharedInputProps}
                    />
                    <InputGroupAddon align="inline-end">
                        <InputGroupText
                            className="text-sm text-blue-900"
                            id={endAddonId}
                        >
                            {endAddon}
                        </InputGroupText>
                    </InputGroupAddon>
                </InputGroup>
            ) : (
                <Input className={className} {...sharedInputProps} />
            )}
            {countedLimit === undefined ? (
                messages
            ) : (
                <NkrCharacterCountRow
                    // The addon swaps the input for a different element, which
                    // the counter has to find and follow again.
                    key={endAddon ? "with-end-addon" : "plain"}
                    id={characterCountId}
                    controlId={inputId}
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

export type { NkrTextInputProps };
export { NkrTextInput };
