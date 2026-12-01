"use client";

import { useMemo } from "react";

import {
    formValidationService,
    restrictNumericKeyDown,
} from "@/building-blocks/application/forms";
import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { countries } from "@/building-blocks/domain/nomenclatures";
import { useFieldError } from "@/components/forms/form-error-context";
import {
    NkrCombobox,
    type NkrComboboxOption,
} from "@/components/forms/nkr-combobox";
import { NkrTextInput } from "@/components/forms/nkr-input";
import { NkrRadioGroup } from "@/components/forms/nkr-radio-group";
import { NkrRowRemoveButton } from "@/components/forms/nkr-row-remove-button";
import { NkrTextarea } from "@/components/forms/nkr-textarea";
import { Button } from "@/components/ui/button";
import { FieldError, FieldLegend, FieldSet } from "@/components/ui/field";
import {
    BOOLEAN_FALSE,
    BOOLEAN_TRUE,
    type TextRow,
    toSubmittedRowIndexes,
} from "./closing-report-form-state";

const countryOptions: readonly NkrComboboxOption[] = countries.all.map(
    (country) => ({ value: country.id, label: country.name }),
);

export function YesNoField({
    disabled,
    label,
    name,
    onValueChange,
    value,
}: {
    readonly disabled: boolean;
    readonly label: Keyword;
    readonly name: string;
    readonly onValueChange: (value: string) => void;
    readonly value: string;
}) {
    const t = useTranslator();
    const options = useMemo(
        () => [
            { value: BOOLEAN_TRUE, label: t(str.procedures.basicData.yes) },
            { value: BOOLEAN_FALSE, label: t(str.procedures.basicData.no) },
        ],
        [t],
    );

    return (
        <NkrRadioGroup
            disabled={disabled}
            label={t(label)}
            name={name}
            onValueChange={onValueChange}
            options={options}
            showRequiredMark
            value={value === "" ? null : value}
        />
    );
}

export function ChoiceField({
    disabled,
    label,
    name,
    onValueChange,
    options,
    required = true,
    value,
}: {
    readonly disabled: boolean;
    readonly label: Keyword;
    readonly name: string;
    readonly onValueChange: (value: string) => void;
    readonly options: readonly {
        readonly value: string;
        readonly label: Keyword;
    }[];
    readonly required?: boolean;
    readonly value: string | null;
}) {
    const t = useTranslator();

    return (
        <NkrRadioGroup
            disabled={disabled}
            label={t(label)}
            name={name}
            onValueChange={onValueChange}
            options={options.map((option) => ({
                value: option.value,
                label: t(option.label),
            }))}
            showRequiredMark={required}
            value={value}
        />
    );
}

export function WholeNumberField({
    disabled,
    label,
    name,
    onValueChange,
    value,
}: {
    readonly disabled: boolean;
    readonly label: Keyword;
    readonly name: string;
    readonly onValueChange: (value: string) => void;
    readonly value: string;
}) {
    const t = useTranslator();

    return (
        <NkrTextInput
            autoComplete="off"
            disabled={disabled}
            inputMode="numeric"
            label={t(label)}
            name={name}
            onChange={(event) => onValueChange(event.target.value)}
            onKeyDown={(event) => restrictNumericKeyDown(event)}
            showRequiredMark
            type="text"
            value={value}
        />
    );
}

export function TextField({
    characterLimit,
    disabled,
    label,
    name,
    onValueChange,
    required = true,
    value,
}: {
    readonly characterLimit?: number;
    readonly disabled: boolean;
    readonly label: Keyword;
    readonly name: string;
    readonly onValueChange: (value: string) => void;
    readonly required?: boolean;
    readonly value: string;
}) {
    const t = useTranslator();

    return (
        <NkrTextInput
            autoComplete="off"
            characterLimit={characterLimit}
            disabled={disabled}
            label={t(label)}
            name={name}
            onChange={(event) => onValueChange(event.target.value)}
            showRequiredMark={required}
            value={value}
        />
    );
}

export function CountryField({
    disabled,
    label,
    name,
    onValueChange,
    value,
}: {
    readonly disabled: boolean;
    readonly label: Keyword;
    readonly name: string;
    readonly onValueChange: (value: string | null) => void;
    readonly value: string | null;
}) {
    const t = useTranslator();

    return (
        <NkrCombobox
            disabled={disabled}
            emptyText={t(str.procedures.basicData.objectSection.noResults)}
            label={t(label)}
            name={name}
            onValueChange={(option: NkrComboboxOption | null) =>
                onValueChange(option?.value ?? null)
            }
            options={countryOptions}
            placeholder={t(
                str.procedures.basicData.objectSection.searchPlaceholder,
            )}
            showRequiredMark
            value={
                countryOptions.find((option) => option.value === value) ?? null
            }
        />
    );
}

export function TextRowsField({
    addLabel,
    characterLimit,
    description,
    disabled,
    fieldName,
    itemLabel,
    legend,
    onRowsChange,
    removeLabel,
    rows,
}: {
    readonly addLabel: Keyword;
    readonly characterLimit?: number;
    readonly description?: Keyword;
    readonly disabled: boolean;
    readonly fieldName: string;
    readonly itemLabel: Keyword;
    readonly legend: Keyword;
    readonly onRowsChange: (rows: readonly TextRow[]) => void;
    readonly removeLabel: Keyword;
    readonly rows: readonly TextRow[];
}) {
    const t = useTranslator();
    const submittedRowIndexes = toSubmittedRowIndexes(rows);

    return (
        <FieldSet>
            <div className="flex items-center justify-between gap-4">
                <FieldLegend>{t(legend)}</FieldLegend>
                <Button
                    color="blue"
                    disabled={disabled}
                    emphasis="secondary"
                    onClick={() =>
                        onRowsChange([
                            ...rows,
                            { key: crypto.randomUUID(), value: "" },
                        ])
                    }
                    size="sm"
                    type="button"
                >
                    {t(addLabel)}
                </Button>
            </div>
            {description === undefined ? null : (
                <p className="text-sm text-muted-foreground">
                    {t(description)}
                </p>
            )}
            <div className="grid gap-3">
                {rows.map((row, index) => (
                    <div
                        className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start"
                        key={row.key}
                    >
                        <NkrTextarea
                            autoComplete="off"
                            characterLimit={characterLimit}
                            disabled={disabled}
                            label={t(itemLabel)}
                            name={
                                submittedRowIndexes[index] == null
                                    ? undefined
                                    : `${fieldName}.${submittedRowIndexes[index]}`
                            }
                            onChange={(event) =>
                                onRowsChange(
                                    rows.map((candidate) =>
                                        candidate.key === row.key
                                            ? {
                                                  ...candidate,
                                                  value: event.target.value,
                                              }
                                            : candidate,
                                    ),
                                )
                            }
                            rows={2}
                            showRequiredMark
                            value={row.value}
                        />
                        <NkrRowRemoveButton
                            disabled={disabled}
                            label={t(removeLabel)}
                            onRemove={() =>
                                onRowsChange(
                                    rows.filter(
                                        (candidate) =>
                                            candidate.key !== row.key,
                                    ),
                                )
                            }
                        />
                    </div>
                ))}
            </div>
            <FieldIssue path={fieldName} />
        </FieldSet>
    );
}

// A list-level issue ("at least one entry") carries the list's path, which no
// rendered input is named after, so it is shown here or not at all.
export function FieldIssue({ path }: { readonly path: string }) {
    const t = useTranslator();
    const error = useFieldError();
    const message = formValidationService.getFieldValidationError(
        error,
        path,
        t,
    );

    if (!message) {
        return null;
    }

    return <FieldError>{message}</FieldError>;
}
