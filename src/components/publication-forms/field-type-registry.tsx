"use client";

import { IconInfoCircle } from "@tabler/icons-react";
import { memo, useMemo } from "react";
import { restrictNumericKeyDown } from "@/building-blocks/application/forms";
import {
    type Keyword,
    str,
    useLocale,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import {
    formatIsoCalendarDate,
    parseIsoCalendarDate,
} from "@/building-blocks/domain/calendar-date";
import type { CultureType } from "@/building-blocks/domain/culture-type";
import {
    type PublicationFormAnswerValue,
    type PublicationFormBoundFieldSource,
    type PublicationFormConstraints,
    type PublicationFormFieldType,
    type PublicationFormNode,
    type PublicationFormPlaceholder,
    withPointNumber,
} from "@/building-blocks/publication-forms-shared/domain";

import { NkrCheckbox } from "@/components/forms/nkr-checkbox";
import { NkrCheckboxGroup } from "@/components/forms/nkr-checkbox-group";
import {
    type NkrCodePickerProps,
    NkrCpvPicker,
    NkrNutsPicker,
} from "@/components/forms/nkr-code-picker";
import {
    NkrCombobox,
    type NkrComboboxOption,
} from "@/components/forms/nkr-combobox";
import {
    NkrDatePicker,
    type NkrDatePickerYearRange,
} from "@/components/forms/nkr-date-picker";
import { NkrTextInput } from "@/components/forms/nkr-input";
import { NkrRadioGroup } from "@/components/forms/nkr-radio-group";
import { NkrSelect } from "@/components/forms/nkr-select";
import { NkrTextarea } from "@/components/forms/nkr-textarea";
import { NkrTimeInput } from "@/components/forms/nkr-time-input";
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import { useShowsNodeIds } from "./node-id-visibility";
import { useBufferedValue } from "./use-buffered-value";

export interface PublicationFormFieldProps {
    readonly node: PublicationFormNode & {
        readonly boundFieldSource?: PublicationFormBoundFieldSource;
        readonly boundFieldUsesFormTerm?: boolean;
    };
    readonly name: string;
    readonly value: PublicationFormAnswerValue | undefined;
    readonly disabled: boolean;
    // Effective required state at this instance: unconditional `required` or a
    // satisfied `requiredWhen` condition (computed by the caller).
    readonly isRequired: boolean;
    readonly onChange: (value: PublicationFormAnswerValue) => void;
    // Amount fields also collect a currency into a companion answer key.
    readonly currencyValue?: string;
    readonly onCurrencyChange?: (value: string) => void;
    readonly unitValue?: string;
    readonly onUnitChange?: (value: string) => void;
}

type FieldComponent = (props: PublicationFormFieldProps) => React.ReactNode;

const checkboxTrue = "true";
const checkboxFalse = "false";

function asString(value: PublicationFormAnswerValue | undefined): string {
    if (Array.isArray(value)) {
        return value[0] ?? "";
    }

    return value ?? "";
}

function asArray(value: PublicationFormAnswerValue | undefined): string[] {
    if (Array.isArray(value)) {
        return value;
    }

    return value ? [value] : [];
}

function toComponentOptions(node: PublicationFormNode, locale: CultureType) {
    return (node.options ?? []).map((option) => ({
        value: option.value,
        label: option.label[locale],
        disabled: option.disabled,
    }));
}

const boundFieldTooltipKeywords: Readonly<
    Record<
        PublicationFormBoundFieldSource,
        Readonly<Record<"form" | "notice", Keyword>>
    >
> = {
    basicData: {
        form: str.publicationForms.field.boundFromBasicDataTooltip,
        notice: str.publicationForms.field.boundFromBasicDataNoticeTooltip,
    },
    concedentContactDetails: {
        form: str.publicationForms.field
            .boundFromConcedentContactDetailsTooltip,
        notice: str.publicationForms.field
            .boundFromConcedentContactDetailsNoticeTooltip,
    },
    concedentName: {
        form: str.publicationForms.field.boundFromConcedentNameTooltip,
        notice: str.publicationForms.field.boundFromConcedentNameNoticeTooltip,
    },
    openingDecision: {
        form: str.publicationForms.field.boundFromOpeningDecisionTooltip,
        notice: str.publicationForms.field
            .boundFromOpeningDecisionNoticeTooltip,
    },
};

const placeholderKeywords: Readonly<
    Record<PublicationFormPlaceholder, Keyword>
> = {
    email: str.publicationForms.field.emailPlaceholder,
    phone: str.publicationForms.field.phonePlaceholder,
    fax: str.publicationForms.field.faxPlaceholder,
};

function FieldLabel({ node }: Pick<PublicationFormFieldProps, "node">) {
    const t = useTranslator();
    const showNodeIds = useShowsNodeIds();
    const label = withPointNumber(t(node.label as Keyword), node.pointNumber);
    const source = node.boundFieldSource;
    const tooltipTerm = node.boundFieldUsesFormTerm ? "form" : "notice";
    const tooltip = source
        ? t(boundFieldTooltipKeywords[source][tooltipTerm])
        : null;

    return (
        <span>
            {label}
            {showNodeIds ? (
                <span className="font-normal text-muted-foreground text-xs">
                    {" "}
                    ({node.id})
                </span>
            ) : null}
            {tooltip ? (
                <TooltipProvider>
                    <Tooltip>
                        <TooltipTrigger
                            render={
                                <button
                                    aria-label={tooltip}
                                    className="ms-1 inline-flex cursor-help align-middle text-muted-foreground"
                                    type="button"
                                />
                            }
                        >
                            <IconInfoCircle aria-hidden className="size-4" />
                        </TooltipTrigger>
                        <TooltipContent>{tooltip}</TooltipContent>
                    </Tooltip>
                </TooltipProvider>
            ) : null}
        </span>
    );
}

function TextField({
    node,
    name,
    value,
    disabled,
    isRequired,
    onChange,
}: PublicationFormFieldProps) {
    const t = useTranslator();
    const buffered = useBufferedValue(asString(value), onChange);

    return (
        <NkrTextInput
            label={<FieldLabel node={node} />}
            name={name}
            placeholder={
                node.placeholder
                    ? t(placeholderKeywords[node.placeholder])
                    : undefined
            }
            value={buffered.value}
            disabled={disabled || node.readOnly}
            showRequiredMark={isRequired}
            maxLength={node.constraints?.maxLength}
            characterLimit={node.constraints?.maxLength}
            onChange={(event) => buffered.onChange(event.target.value)}
            onBlur={buffered.onBlur}
        />
    );
}

function TextareaField({
    node,
    name,
    value,
    disabled,
    isRequired,
    onChange,
}: PublicationFormFieldProps) {
    const buffered = useBufferedValue(asString(value), onChange);

    return (
        <NkrTextarea
            label={<FieldLabel node={node} />}
            name={name}
            value={buffered.value}
            disabled={disabled || node.readOnly}
            showRequiredMark={isRequired}
            maxLength={node.constraints?.maxLength}
            characterLimit={node.constraints?.maxLength}
            onChange={(event) => buffered.onChange(event.target.value)}
            onBlur={buffered.onBlur}
        />
    );
}

function SelectField({
    node,
    name,
    value,
    disabled,
    isRequired,
    onChange,
}: PublicationFormFieldProps) {
    const locale = useLocale();

    return (
        <NkrSelect
            label={<FieldLabel node={node} />}
            name={name}
            options={toComponentOptions(node, locale)}
            value={asString(value) || null}
            disabled={disabled || node.readOnly}
            showRequiredMark={isRequired}
            onValueChange={(next) => onChange((next as string) ?? "")}
            onClear={() => onChange("")}
        />
    );
}

function ComboboxField(props: PublicationFormFieldProps) {
    switch (props.node.nomenclature?.source) {
        case "cpv":
            return <CodePickerField {...props} Picker={NkrCpvPicker} />;
        case "nuts":
            return <CodePickerField {...props} Picker={NkrNutsPicker} />;
        default:
            return <OptionsComboboxField {...props} />;
    }
}

function CodePickerField({
    Picker,
    node,
    name,
    value,
    disabled,
    isRequired,
    onChange,
}: PublicationFormFieldProps & {
    readonly Picker: React.ComponentType<NkrCodePickerProps>;
}) {
    return (
        <Picker
            label={<FieldLabel node={node} />}
            name={name}
            value={asString(value) || null}
            disabled={disabled || node.readOnly}
            showRequiredMark={isRequired}
            leavesOnly={node.nomenclature?.leavesOnly}
            onValueChange={(next) => onChange(next ?? "")}
        />
    );
}

// A stored answer that is no option — a name kept from when the node was text,
// or an entry retired since — shows as it is rather than as an empty field, the
// way the printed notice already does.
function toUnmatchedOption(value: string): NkrComboboxOption | null {
    return value === "" ? null : { value, label: value };
}

function OptionsComboboxField({
    node,
    name,
    value,
    disabled,
    isRequired,
    onChange,
}: PublicationFormFieldProps) {
    const locale = useLocale();
    // Stable option identity lets base-ui skip re-mapping the (potentially large,
    // e.g. CPV) list on every keystroke; node comes from the cached schema.
    const options = useMemo<NkrComboboxOption[]>(
        () => toComponentOptions(node, locale),
        [node, locale],
    );
    const current = asString(value);
    const selectedOption =
        options.find((option) => option.value === current) ??
        toUnmatchedOption(current);

    return (
        <NkrCombobox
            label={<FieldLabel node={node} />}
            name={name}
            options={options}
            value={selectedOption}
            disabled={disabled || node.readOnly}
            showRequiredMark={isRequired}
            onValueChange={(option) => onChange(option?.value ?? "")}
        />
    );
}

function RadioField({
    node,
    name,
    value,
    disabled,
    isRequired,
    onChange,
}: PublicationFormFieldProps) {
    const locale = useLocale();

    return (
        <NkrRadioGroup
            label={<FieldLabel node={node} />}
            name={name}
            options={toComponentOptions(node, locale)}
            value={asString(value) || null}
            disabled={disabled || node.readOnly}
            showRequiredMark={isRequired}
            onValueChange={(next) => onChange(next)}
            onClear={() => onChange("")}
        />
    );
}

function MultiselectField({
    node,
    name,
    value,
    disabled,
    isRequired,
    onChange,
}: PublicationFormFieldProps) {
    const locale = useLocale();

    return (
        <NkrCheckboxGroup
            label={<FieldLabel node={node} />}
            name={name}
            options={toComponentOptions(node, locale)}
            values={asArray(value)}
            disabled={disabled || node.readOnly}
            showRequiredMark={isRequired}
            onValuesChange={(values) => onChange(values)}
        />
    );
}

function CheckboxField({
    node,
    name,
    value,
    disabled,
    isRequired,
    onChange,
}: PublicationFormFieldProps) {
    return (
        <NkrCheckbox
            label={<FieldLabel node={node} />}
            name={name}
            checked={asString(value) === checkboxTrue}
            disabled={disabled || node.readOnly}
            showRequiredMark={isRequired}
            onCheckedChange={(checked) =>
                onChange(checked ? checkboxTrue : checkboxFalse)
            }
        />
    );
}

function toAbsoluteYearRange(
    yearRange: PublicationFormConstraints["yearRange"],
): NkrDatePickerYearRange | undefined {
    if (!yearRange) {
        return undefined;
    }

    const currentYear = new Date().getFullYear();

    return {
        fromYear: currentYear + (yearRange.fromYearOffset ?? 0),
        toYear: currentYear + (yearRange.toYearOffset ?? 0),
    };
}

function DateField({
    node,
    name,
    value,
    disabled,
    isRequired,
    onChange,
}: PublicationFormFieldProps) {
    const stringValue = asString(value);

    return (
        <NkrDatePicker
            labelNode={<FieldLabel node={node} />}
            name={name}
            value={stringValue ? parseIsoCalendarDate(stringValue) : null}
            disabled={disabled || node.readOnly}
            showRequiredMark={isRequired}
            onValueChange={(date) =>
                onChange(date ? formatIsoCalendarDate(date) : "")
            }
            onClear={() => onChange("")}
            yearRange={toAbsoluteYearRange(node.constraints?.yearRange)}
        />
    );
}

function TimeField({
    node,
    name,
    value,
    disabled,
    isRequired,
    onChange,
}: PublicationFormFieldProps) {
    return (
        <NkrTimeInput
            label={<FieldLabel node={node} />}
            name={name}
            value={asString(value)}
            disabled={disabled || node.readOnly}
            showRequiredMark={isRequired}
            onValueChange={onChange}
        />
    );
}

function NumberField({
    node,
    name,
    value,
    disabled,
    isRequired,
    onChange,
    unitValue,
    onUnitChange,
}: PublicationFormFieldProps) {
    const t = useTranslator();
    const locale = useLocale();
    const unit = node.unit;
    const unitOptions = useMemo<NkrComboboxOption[]>(
        () =>
            (unit?.options ?? []).map((option) => ({
                value: option.value,
                label: option.label[locale],
                disabled: option.disabled,
            })),
        [unit, locale],
    );
    const selectedUnit =
        unitOptions.find((option) => option.value === unitValue) ?? null;

    const input = (
        <NkrTextInput
            label={<FieldLabel node={node} />}
            name={name}
            type="text"
            inputMode="decimal"
            value={asString(value)}
            disabled={disabled || node.readOnly}
            showRequiredMark={isRequired}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={(event) =>
                restrictNumericKeyDown(event, {
                    allowDecimal: true,
                    allowNegative: (node.constraints?.min ?? 0) < 0,
                })
            }
        />
    );

    if (!unit || !onUnitChange) {
        return input;
    }

    return (
        // Aligned at the top, not the bottom: a validation message renders under
        // its own control, and `items-end` would push the companion down by the
        // height of the other's error.
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
            <div className="flex-1">{input}</div>
            <div className="sm:w-48">
                <NkrCombobox
                    label={t(str.publicationForms.field.unit)}
                    name={`${name}-unit`}
                    options={unitOptions}
                    value={selectedUnit}
                    disabled={disabled || node.readOnly}
                    showRequiredMark={isRequired}
                    onValueChange={(option) =>
                        onUnitChange(option?.value ?? "")
                    }
                />
            </div>
        </div>
    );
}

function AmountField({
    node,
    name,
    value,
    disabled,
    isRequired,
    onChange,
    currencyValue,
    onCurrencyChange,
}: PublicationFormFieldProps) {
    const t = useTranslator();
    const locale = useLocale();
    const currency = node.currency;
    const currencyOptions = useMemo<NkrComboboxOption[]>(
        () =>
            (currency?.options ?? []).map((option) => ({
                value: option.value,
                label: option.label[locale],
                disabled: option.disabled,
            })),
        [currency, locale],
    );
    const selectedCurrency =
        currencyOptions.find((option) => option.value === currencyValue) ??
        null;

    return (
        // Top-aligned for the same reason as the measure/unit pair above.
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
            <div className="flex-1">
                <NkrTextInput
                    label={<FieldLabel node={node} />}
                    name={name}
                    type="text"
                    inputMode="decimal"
                    value={asString(value)}
                    disabled={disabled || node.readOnly}
                    showRequiredMark={isRequired}
                    onChange={(event) => onChange(event.target.value)}
                    onKeyDown={(event) =>
                        restrictNumericKeyDown(event, {
                            allowDecimal: true,
                            allowNegative: (node.constraints?.min ?? 0) < 0,
                        })
                    }
                />
            </div>
            {currency && onCurrencyChange ? (
                <div className="sm:w-48">
                    <NkrCombobox
                        label={t(str.publicationForms.field.currency)}
                        name={`${name}-currency`}
                        options={currencyOptions}
                        value={selectedCurrency}
                        // Bound amounts bind their currency companion too, so a
                        // system-owned amount (`node.readOnly`) locks the currency
                        // alongside the value — otherwise the user could pick a
                        // currency the server immediately reverts.
                        disabled={disabled || node.readOnly}
                        showRequiredMark={isRequired}
                        onValueChange={(option) =>
                            onCurrencyChange(option?.value ?? "")
                        }
                    />
                </div>
            ) : null}
        </div>
    );
}

function UrlField({
    node,
    name,
    value,
    disabled,
    isRequired,
    onChange,
}: PublicationFormFieldProps) {
    const t = useTranslator();
    const buffered = useBufferedValue(asString(value), onChange);

    return (
        <NkrTextInput
            label={<FieldLabel node={node} />}
            name={name}
            type="url"
            placeholder={t(str.publicationForms.field.urlPlaceholder)}
            value={buffered.value}
            disabled={disabled || node.readOnly}
            showRequiredMark={isRequired}
            maxLength={node.constraints?.maxLength}
            characterLimit={node.constraints?.maxLength}
            onChange={(event) => buffered.onChange(event.target.value)}
            onBlur={buffered.onBlur}
        />
    );
}

function FileField({
    node,
    name,
    value,
    disabled,
    isRequired,
    onChange,
}: PublicationFormFieldProps) {
    return (
        <NkrTextInput
            label={<FieldLabel node={node} />}
            name={name}
            value={asString(value)}
            disabled={disabled || node.readOnly}
            showRequiredMark={isRequired}
            onChange={(event) => onChange(event.target.value)}
        />
    );
}

// Memoized so editing one field does not re-render every other field on the
// page. The node passes identity-stable `onChange`/`value`/`node` props, so an
// untouched field skips rendering when an unrelated answer changes.
const fieldTypeRegistry: Record<PublicationFormFieldType, FieldComponent> = {
    text: memo(TextField),
    textarea: memo(TextareaField),
    select: memo(SelectField),
    combobox: memo(ComboboxField),
    multiselect: memo(MultiselectField),
    checkbox: memo(CheckboxField),
    radio: memo(RadioField),
    date: memo(DateField),
    time: memo(TimeField),
    number: memo(NumberField),
    amount: memo(AmountField),
    url: memo(UrlField),
    file: memo(FileField),
};

export function getFieldComponent(
    fieldType: PublicationFormFieldType,
): FieldComponent {
    return fieldTypeRegistry[fieldType] ?? TextField;
}
