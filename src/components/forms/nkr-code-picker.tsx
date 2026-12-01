"use client";

import { IconListSearch, IconX } from "@tabler/icons-react";
import { memo, useId, useState } from "react";

import { formValidationService } from "@/building-blocks/application/forms";
import {
    str,
    useLocale,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import type { CultureType } from "@/building-blocks/domain/culture-type";
import { cpvCodes, nutsCodes } from "@/building-blocks/domain/nomenclatures";
import type { ResultError } from "@/building-blocks/domain/result";
import {
    CodePickerDialog,
    type CodePickerNomenclature,
    type CodePickerSelection,
} from "@/components/forms/code-picker-dialog";
import {
    type CodeTreeNomenclature,
    formatCodeLabel,
} from "@/components/forms/code-tree";
import { useFieldError } from "@/components/forms/form-error-context";
import { cn, tw } from "@/components/lib/utils";
import { Button } from "@/components/ui/button";
import {
    Field,
    FieldDescription,
    FieldError,
    FieldLabel,
} from "@/components/ui/field";
import { inputClassName } from "@/components/ui/input";
import { InputGroupButton } from "@/components/ui/input-group";

type NkrCodePickerFieldProps = {
    readonly id?: string;
    readonly label?: React.ReactNode;
    readonly description?: React.ReactNode;
    readonly name?: string;
    readonly placeholder?: string;
    readonly disabled?: boolean;
    readonly required?: boolean;
    // Visual `*` only. Defaults to `required`. Decouple to mark a field as
    // expected while still allowing draft saves (validation enforced elsewhere).
    readonly showRequiredMark?: boolean;
    // Lets only entries without children be picked; the rest stay navigable.
    readonly leavesOnly?: boolean;
    readonly resultError?: ResultError | null;
};

type NkrCodePickerProps = NkrCodePickerFieldProps &
    (
        | {
              readonly multiple?: false;
              readonly value: string | null;
              readonly onValueChange: (value: string | null) => void;
          }
        | {
              readonly multiple: true;
              readonly values: readonly string[];
              readonly onValuesChange: (values: string[]) => void;
          }
    );

type TriggerProps = {
    readonly controlId: string;
    readonly codes: CodeTreeNomenclature;
    readonly placeholderText: string;
    readonly hasLabel: boolean;
    readonly disabled?: boolean;
    readonly hasError: boolean;
    readonly describedBy?: string;
    readonly locale: CultureType;
    readonly onOpen: () => void;
};

const cpvPickerNomenclature: CodePickerNomenclature = {
    codes: cpvCodes,
    keywords: str.core.cpvPicker,
};

const nutsPickerNomenclature: CodePickerNomenclature = {
    codes: nutsCodes,
    keywords: str.core.nutsPicker,
};

// Mirrors the date picker trigger: the shared input look on a button, with the
// filled tint driven by `data-has-value` because a button has no placeholder
// state for `not-placeholder-shown` to key off.
const triggerClassName = tw`not-placeholder-shown:bg-transparent
    data-[has-value=true]:bg-blue-50 disabled:data-[has-value=true]:bg-blacks-50`;

const singleTriggerClassName = tw`flex items-center justify-between gap-2 text-left font-normal`;

const multipleTriggerClassName = tw`absolute inset-0 h-auto w-full cursor-pointer`;

function toSelection(props: NkrCodePickerProps): CodePickerSelection {
    if (props.multiple) {
        return {
            mode: "multiple",
            values: props.values,
            onConfirm: props.onValuesChange,
        };
    }

    return {
        mode: "single",
        value: props.value,
        onConfirm: props.onValueChange,
    };
}

function toSelectedIds(props: NkrCodePickerProps): readonly string[] {
    if (props.multiple) {
        return props.values;
    }

    return props.value ? [props.value] : [];
}

const NkrCpvPicker = memo(function NkrCpvPicker(props: NkrCodePickerProps) {
    return <NkrCodePicker {...props} nomenclature={cpvPickerNomenclature} />;
});

const NkrNutsPicker = memo(function NkrNutsPicker(props: NkrCodePickerProps) {
    return <NkrCodePicker {...props} nomenclature={nutsPickerNomenclature} />;
});

function NkrCodePicker(
    props: NkrCodePickerProps & {
        readonly nomenclature: CodePickerNomenclature;
    },
) {
    const {
        id,
        label,
        description,
        name,
        placeholder,
        disabled,
        required,
        showRequiredMark = required,
        leavesOnly,
        resultError,
        nomenclature,
    } = props;
    const t = useTranslator();
    const locale = useLocale();
    const generatedId = useId();
    const [open, setOpen] = useState(false);
    const controlId = id ?? generatedId;
    const descriptionId = `${controlId}-description`;
    const errorId = `${controlId}-error`;
    const resolvedError = useFieldError(resultError);
    const error = formValidationService.getFieldValidationError(
        resolvedError,
        name,
        t,
    );
    const hasError = Boolean(error);
    const describedBy =
        [description && descriptionId, hasError && errorId]
            .filter(Boolean)
            .join(" ") || undefined;
    const placeholderText =
        placeholder ??
        t(
            props.multiple
                ? nomenclature.keywords.placeholderMultiple
                : nomenclature.keywords.placeholder,
        );
    const triggerProps: TriggerProps = {
        controlId,
        codes: nomenclature.codes,
        placeholderText,
        hasLabel: Boolean(label),
        disabled,
        hasError,
        describedBy,
        locale,
        onOpen: () => setOpen(true),
    };

    return (
        <Field
            data-disabled={disabled || undefined}
            data-invalid={hasError || undefined}
        >
            {label && (
                <FieldLabel
                    htmlFor={controlId}
                    showRequiredMark={showRequiredMark}
                    requiredLabel={
                        required || showRequiredMark
                            ? t(str.core.field.required)
                            : undefined
                    }
                >
                    {label}
                </FieldLabel>
            )}
            {name &&
                toSelectedIds(props).map((selectedId) => (
                    <input
                        disabled={disabled}
                        key={selectedId}
                        name={name}
                        type="hidden"
                        value={selectedId}
                    />
                ))}
            {props.multiple ? (
                <MultipleValuesTrigger
                    {...triggerProps}
                    onValuesChange={props.onValuesChange}
                    values={props.values}
                />
            ) : (
                <SingleValueTrigger
                    {...triggerProps}
                    onValueChange={props.onValueChange}
                    required={required}
                    value={props.value}
                />
            )}
            {description && (
                <FieldDescription id={descriptionId}>
                    {description}
                </FieldDescription>
            )}
            {hasError && <FieldError id={errorId}>{error}</FieldError>}
            <CodePickerDialog
                leavesOnly={leavesOnly}
                nomenclature={nomenclature}
                onOpenChange={setOpen}
                open={open}
                selection={toSelection(props)}
            />
        </Field>
    );
}

function SingleValueTrigger({
    controlId,
    codes,
    placeholderText,
    hasLabel,
    disabled,
    hasError,
    describedBy,
    locale,
    onOpen,
    required,
    value,
    onValueChange,
}: TriggerProps & {
    readonly required?: boolean;
    readonly value: string | null;
    readonly onValueChange: (value: string | null) => void;
}) {
    const t = useTranslator();
    const hasValue = Boolean(value);
    const showClear = hasValue && !disabled;

    const handleClear = () => {
        onValueChange(null);
        document.getElementById(controlId)?.focus();
    };

    return (
        <div className="relative">
            <button
                aria-describedby={describedBy}
                aria-haspopup="dialog"
                aria-invalid={hasError || undefined}
                aria-label={hasLabel ? undefined : placeholderText}
                className={cn(
                    inputClassName,
                    triggerClassName,
                    singleTriggerClassName,
                    !hasValue && "text-blacks-600",
                    showClear && "pr-8",
                )}
                data-has-value={hasValue || undefined}
                data-required={required || undefined}
                data-slot="code-picker-trigger"
                disabled={disabled}
                id={controlId}
                onClick={onOpen}
                type="button"
            >
                <span className="min-w-0 truncate">
                    {value
                        ? formatCodeLabel(codes, value, locale)
                        : placeholderText}
                </span>
                {!showClear && (
                    <IconListSearch
                        aria-hidden="true"
                        className="size-4 shrink-0 text-blue-900"
                    />
                )}
            </button>
            {showClear && (
                <InputGroupButton
                    aria-label={t(str.core.field.clearValue)}
                    className="absolute top-1/2 right-1.5 -translate-y-1/2"
                    emphasis="tertiary"
                    onClick={handleClear}
                    size="icon-xs"
                >
                    <IconX className="pointer-events-none" />
                </InputGroupButton>
            )}
        </div>
    );
}

// The button fills the whole box behind the chips. The chip layer lets clicks
// fall through to it everywhere except on the remove buttons, so pressing a
// chip's text opens the dialog while its × removes the code, without nesting
// one interactive element inside another.
function MultipleValuesTrigger({
    controlId,
    codes,
    placeholderText,
    hasLabel,
    disabled,
    hasError,
    describedBy,
    locale,
    onOpen,
    values,
    onValuesChange,
}: TriggerProps & {
    readonly values: readonly string[];
    readonly onValuesChange: (values: string[]) => void;
}) {
    const t = useTranslator();
    const hasValues = values.length > 0;

    const removeValue = (value: string) =>
        onValuesChange(values.filter((current) => current !== value));

    return (
        <div
            className="group/code-multi relative"
            data-disabled={disabled || undefined}
        >
            <button
                aria-describedby={describedBy}
                aria-haspopup="dialog"
                aria-invalid={hasError || undefined}
                aria-label={hasLabel ? undefined : placeholderText}
                className={cn(
                    inputClassName,
                    triggerClassName,
                    multipleTriggerClassName,
                )}
                data-has-value={hasValues || undefined}
                data-slot="code-multi-picker-trigger"
                disabled={disabled}
                id={controlId}
                onClick={onOpen}
                type="button"
            />
            <div className="pointer-events-none relative flex min-h-11 items-center gap-2 py-1.5 pr-2.5 pl-2.5 group-data-[disabled=true]/code-multi:text-blacks-700 group-data-[disabled=true]/code-multi:opacity-70">
                {hasValues ? (
                    <ul className="flex min-w-0 flex-1 flex-wrap gap-1">
                        {values.map((value) => (
                            <li
                                className="flex min-h-6 max-w-full items-center gap-0.5 rounded-sm bg-muted-foreground/10 px-2 font-medium text-foreground text-xs/relaxed wrap-anywhere"
                                data-slot="code-picker-chip"
                                key={value}
                            >
                                {formatCodeLabel(codes, value, locale)}
                                {!disabled && (
                                    <Button
                                        aria-label={t(
                                            str.core.codePicker.removeCode,
                                            { code: value },
                                        )}
                                        className="-mr-0.5 ml-0.5 size-4 shrink-0 rounded-sm border-transparent opacity-50 pointer-events-auto hover:opacity-100 [&_svg]:size-3"
                                        emphasis="tertiary"
                                        onClick={() => removeValue(value)}
                                        size="icon-2xs"
                                        type="button"
                                    >
                                        <IconX className="pointer-events-none" />
                                    </Button>
                                )}
                            </li>
                        ))}
                    </ul>
                ) : (
                    <span className="min-w-0 flex-1 truncate text-blacks-600 text-sm">
                        {placeholderText}
                    </span>
                )}
                <IconListSearch
                    aria-hidden="true"
                    className="size-4 shrink-0 text-blue-900"
                />
            </div>
        </div>
    );
}

export type { NkrCodePickerProps };
export { NkrCpvPicker, NkrNutsPicker };
