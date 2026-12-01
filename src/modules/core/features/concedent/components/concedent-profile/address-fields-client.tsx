"use client";

import { memo, useCallback, useMemo } from "react";

import {
    str,
    useLocale,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import type { CultureType } from "@/building-blocks/domain/culture-type";
import {
    districts,
    municipalities,
    settlements,
} from "@/building-blocks/domain/nomenclatures";
import type { ResultError } from "@/building-blocks/domain/result";
import {
    phoneMaxLength,
    websiteUrlMaxLength,
} from "@/building-blocks/domain/validation";
import { NkrNutsPicker } from "@/components/forms/nkr-code-picker";
import {
    NkrCombobox,
    type NkrComboboxOption,
} from "@/components/forms/nkr-combobox";
import { NkrTextInput } from "@/components/forms/nkr-input";
import { NkrTextarea } from "@/components/forms/nkr-textarea";
import {
    ContactDetailsAddressMaxLength,
    ContactDetailsServiceNameMaxLength,
} from "../../domain/concedent-contact-details";
import type { AddressValue } from "./address-value";

// Locale-driven label: Bulgarian `name` by default, English `nameEn` for `en`.
function localeName(
    item: { readonly name: string; readonly nameEn: string },
    locale: CultureType,
): string {
    return locale === "en" ? item.nameEn : item.name;
}

function toOptions(
    items: ReadonlyArray<{
        readonly id: string;
        readonly name: string;
        readonly nameEn: string;
    }>,
    locale: CultureType,
): NkrComboboxOption[] {
    return items.map((item) => ({
        value: item.id,
        label: localeName(item, locale),
    }));
}

function AddressFieldsComponent({
    prefix,
    value,
    onChangeAction,
    readOnly,
    includeServiceName = false,
    resultError,
}: {
    readonly prefix: string;
    readonly value: AddressValue;
    readonly onChangeAction: React.Dispatch<React.SetStateAction<AddressValue>>;
    readonly readOnly: boolean;
    readonly includeServiceName?: boolean;
    readonly resultError?: ResultError | null;
}) {
    const t = useTranslator();
    const locale = useLocale();

    // District options are static; municipality/settlement are derived from the
    // current parent selection so the cascade only offers valid children.
    const districtOptions = useMemo(
        () => toOptions(districts.all, locale),
        [locale],
    );
    const municipalityOptions = useMemo(
        () =>
            value.districtId
                ? toOptions(
                      municipalities.getByDistrictId(value.districtId),
                      locale,
                  )
                : [],
        [value.districtId, locale],
    );
    const settlementOptions = useMemo(
        () =>
            value.municipalityId
                ? toOptions(
                      settlements.getByMunicipalityId(value.municipalityId),
                      locale,
                  )
                : [],
        [value.municipalityId, locale],
    );
    // All updates use functional updaters so the callbacks never depend on the
    // current `value`. That keeps their identity stable across keystrokes, so
    // the memoized comboboxes/inputs only re-render when their own value
    // changes — not on every change elsewhere in the same section.

    // Selecting a parent invalidates its descendants, so changing district
    // clears municipality + settlement and changing municipality clears
    // settlement. The nuts code is independent of this hierarchy.
    const handleDistrictChange = useCallback(
        (districtId: string) => {
            onChangeAction((prev) => ({
                ...prev,
                districtId,
                municipalityId: "",
                settlementId: "",
            }));
        },
        [onChangeAction],
    );

    const handleMunicipalityChange = useCallback(
        (municipalityId: string) => {
            onChangeAction((prev) => ({
                ...prev,
                municipalityId,
                settlementId: "",
            }));
        },
        [onChangeAction],
    );

    const handleNutsCodeChange = useCallback(
        (nutsCode: string | null) => {
            onChangeAction((prev) => ({ ...prev, nutsCode: nutsCode ?? "" }));
        },
        [onChangeAction],
    );

    // Returns a stable setter for a single field (memoized per field name) so
    // each input keeps the same `onChange` identity between renders.
    const setField = useCallback(
        (field: keyof AddressValue) => (fieldValue: string) => {
            onChangeAction((prev) => ({ ...prev, [field]: fieldValue }));
        },
        [onChangeAction],
    );
    const fieldSetters = useMemo(
        () => ({
            settlementId: setField("settlementId"),
            postCode: setField("postCode"),
            email: setField("email"),
            phoneNumber: setField("phoneNumber"),
            faxNumber: setField("faxNumber"),
            websiteUrl: setField("websiteUrl"),
            serviceName: setField("serviceName"),
            address: setField("address"),
        }),
        [setField],
    );

    return (
        <div className="grid gap-y-6 gap-x-4 sm:grid-cols-2">
            <LocationCombobox
                name={`${prefix}.districtId`}
                label={t(str.core.concedents.profile.district)}
                options={districtOptions}
                value={value.districtId}
                onChange={handleDistrictChange}
                readOnly={readOnly}
                required
                resultError={resultError}
                noResultsText={t(str.core.concedents.profile.noResults)}
            />
            <LocationCombobox
                name={`${prefix}.municipalityId`}
                label={t(str.core.concedents.profile.municipality)}
                options={municipalityOptions}
                value={value.municipalityId}
                onChange={handleMunicipalityChange}
                readOnly={readOnly || !value.districtId}
                required
                resultError={resultError}
                noResultsText={t(str.core.concedents.profile.noResults)}
            />
            <LocationCombobox
                name={`${prefix}.settlementId`}
                label={t(str.core.concedents.profile.settlement)}
                options={settlementOptions}
                value={value.settlementId}
                onChange={fieldSetters.settlementId}
                readOnly={readOnly || !value.municipalityId}
                required
                resultError={resultError}
                noResultsText={t(str.core.concedents.profile.noResults)}
            />
            <NkrNutsPicker
                name={`${prefix}.nutsCode`}
                label={t(str.core.concedents.profile.nutsCode)}
                value={value.nutsCode || null}
                onValueChange={handleNutsCodeChange}
                disabled={readOnly}
                required
                resultError={resultError}
            />
            <AddressTextField
                label={t(str.core.concedents.profile.postCode)}
                name={`${prefix}.postCode`}
                value={value.postCode}
                onValueChange={fieldSetters.postCode}
                readOnly={readOnly}
                required
                resultError={resultError}
            />
            <AddressTextField
                label={t(str.core.concedents.profile.email)}
                name={`${prefix}.email`}
                type="email"
                placeholder={t(str.core.concedents.profile.emailPlaceholder)}
                value={value.email}
                onValueChange={fieldSetters.email}
                readOnly={readOnly}
                required
                resultError={resultError}
            />
            <AddressTextField
                label={t(str.core.concedents.profile.phoneNumber)}
                name={`${prefix}.phoneNumber`}
                placeholder={t(
                    str.core.concedents.profile.phoneNumberPlaceholder,
                )}
                value={value.phoneNumber}
                onValueChange={fieldSetters.phoneNumber}
                characterLimit={phoneMaxLength}
                readOnly={readOnly}
                required
                resultError={resultError}
            />
            <AddressTextField
                label={t(str.core.concedents.profile.faxNumber)}
                name={`${prefix}.faxNumber`}
                placeholder={t(
                    str.core.concedents.profile.faxNumberPlaceholder,
                )}
                value={value.faxNumber}
                onValueChange={fieldSetters.faxNumber}
                characterLimit={phoneMaxLength}
                readOnly={readOnly}
                resultError={resultError}
            />
            <AddressTextField
                label={t(str.core.concedents.profile.websiteUrl)}
                name={`${prefix}.websiteUrl`}
                placeholder={t(
                    str.core.concedents.profile.websiteUrlPlaceholder,
                )}
                value={value.websiteUrl}
                onValueChange={fieldSetters.websiteUrl}
                characterLimit={websiteUrlMaxLength}
                readOnly={readOnly}
                required
                resultError={resultError}
            />
            {includeServiceName && (
                <AddressTextField
                    label={t(str.core.concedents.profile.serviceName)}
                    name={`${prefix}.serviceName`}
                    value={value.serviceName}
                    onValueChange={fieldSetters.serviceName}
                    characterLimit={ContactDetailsServiceNameMaxLength}
                    readOnly={readOnly}
                    required
                    resultError={resultError}
                />
            )}
            <AddressTextField
                multiline
                className="sm:col-start-1"
                label={t(str.core.concedents.profile.address)}
                name={`${prefix}.address`}
                value={value.address}
                onValueChange={fieldSetters.address}
                characterLimit={ContactDetailsAddressMaxLength}
                readOnly={readOnly}
                required
                resultError={resultError}
            />
        </div>
    );
}

export const AddressFields = memo(AddressFieldsComponent);

// Thin id-based wrapper over `NkrCombobox`: the underlying base-ui combobox is
// controlled by the selected option object, but the form only cares about ids,
// so we translate in both directions here.
const LocationCombobox = memo(function LocationCombobox({
    name,
    label,
    placeholder,
    options,
    value,
    onChange,
    readOnly,
    required,
    resultError,
    noResultsText,
}: {
    readonly name: string;
    readonly label: string;
    readonly placeholder?: string;
    readonly options: readonly NkrComboboxOption[];
    readonly value: string;
    readonly onChange: (value: string) => void;
    readonly readOnly: boolean;
    readonly required?: boolean;
    readonly resultError?: ResultError | null;
    readonly noResultsText: string;
}) {
    const selectedOption =
        options.find((option) => option.value === value) ?? null;

    return (
        <NkrCombobox
            name={name}
            label={label}
            placeholder={placeholder}
            options={options}
            value={selectedOption}
            onValueChange={(option: NkrComboboxOption | null) =>
                onChange(option?.value ?? "")
            }
            disabled={readOnly}
            required={required}
            emptyText={noResultsText}
            resultError={resultError}
        />
    );
});

// Memoized text/textarea field with a value-only change callback. Because the
// callback identity is stable (see `fieldSetters`), a keystroke in one field
// does not re-render the others in the same section.
const AddressTextField = memo(function AddressTextField({
    multiline = false,
    className,
    label,
    name,
    type,
    placeholder,
    value,
    onValueChange,
    characterLimit,
    readOnly,
    required,
    resultError,
}: {
    readonly multiline?: boolean;
    readonly className?: string;
    readonly label: string;
    readonly name: string;
    readonly type?: string;
    readonly placeholder?: string;
    readonly value: string;
    readonly onValueChange: (value: string) => void;
    readonly characterLimit?: number;
    readonly readOnly: boolean;
    readonly required?: boolean;
    readonly resultError?: ResultError | null;
}) {
    // `className` controls this field's grid placement, so it must land on the
    // grid item itself (a wrapping div) rather than the inner control, which the
    // Nkr inputs forward `className` to.
    return (
        <div className={className}>
            {multiline ? (
                <NkrTextarea
                    label={label}
                    name={name}
                    value={value}
                    onChange={(event) => onValueChange(event.target.value)}
                    characterLimit={characterLimit}
                    readOnly={readOnly}
                    required={required}
                    resultError={resultError}
                />
            ) : (
                <NkrTextInput
                    label={label}
                    name={name}
                    type={type}
                    placeholder={placeholder}
                    value={value}
                    onChange={(event) => onValueChange(event.target.value)}
                    characterLimit={characterLimit}
                    readOnly={readOnly}
                    required={required}
                    resultError={resultError}
                />
            )}
        </div>
    );
});
