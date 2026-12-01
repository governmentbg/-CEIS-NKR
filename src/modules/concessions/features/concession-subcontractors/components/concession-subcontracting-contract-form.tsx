"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { parseDecimalInput } from "@/building-blocks/application/format";
import {
    formValidationService,
    restrictNumericKeyDown,
    useUnsavedChangesGuard,
} from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { countries } from "@/building-blocks/domain/nomenclatures";
import type { ResultError } from "@/building-blocks/domain/result";
import {
    AwaitingEnrichmentLockTooltip,
    useAwaitingEnrichmentLock,
} from "@/components/common/awaiting-enrichment-lock";
import { NkrUnsavedChangesDialog } from "@/components/dialogs/nkr-unsaved-changes-dialog";
import {
    NkrCombobox,
    type NkrComboboxOption,
} from "@/components/forms/nkr-combobox";
import { NkrDatePicker } from "@/components/forms/nkr-date-picker";
import { NkrForm } from "@/components/forms/nkr-form";
import { NkrTextInput } from "@/components/forms/nkr-input";
import { NkrMultiCombobox } from "@/components/forms/nkr-multi-combobox";
import { NkrRadioGroup } from "@/components/forms/nkr-radio-group";
import { NkrSelect } from "@/components/forms/nkr-select";
import { Button } from "@/components/ui/button";
import { FieldLegend, FieldSet } from "@/components/ui/field";
import { createConcessionSubcontractingContractAction } from "../application/create-concession-subcontracting-contract/create-concession-subcontracting-contract.action";
import { updateConcessionSubcontractingContractAction } from "../application/update-concession-subcontracting-contract/update-concession-subcontracting-contract.action";
import {
    ConcessionSubcontractingContractNumberMaxLength,
    ConcessionSubcontractingSubcontractorNameMaxLength,
    ConcessionSubcontractingSubcontractorRegisterMaxLength,
    ConcessionSubcontractingSubcontractorRegistrationNumberMaxLength,
} from "../domain/concession-subcontracting-contract";
import { ConcessionSubcontractingContractStatus } from "../domain/concession-subcontracting-contract-status";
import { getConcessionSubcontractingContractStatusLabel } from "./concession-subcontracting-contract-status-labels";

const labels = str.concessions.subcontracting.contractForm;

const countryOptions: readonly NkrComboboxOption[] = countries.all.map(
    (country) => ({ value: country.id, label: country.name }),
);

function booleanToRadioValue(value: boolean | null): string | null {
    if (value === null) {
        return null;
    }

    return value ? "yes" : "no";
}

// The per-form id-based wrapper this codebase's forms already use over
// NkrCombobox: base-ui is controlled by the option object, but the form only
// tracks the ISO code, so it translates both ways
// (docs/adr/0025-concession-subcontractors.md).
function SubcontractorCountryCombobox({
    value,
    onChange,
    disabled,
    resultError,
}: {
    readonly value: string | null;
    readonly onChange: (value: string | null) => void;
    readonly disabled?: boolean;
    readonly resultError: ResultError | null;
}) {
    const t = useTranslator();
    const selectedOption =
        countryOptions.find((option) => option.value === value) ?? null;

    return (
        <NkrCombobox
            disabled={disabled}
            emptyText={t(labels.noCountry)}
            label={t(labels.subcontractorCountryLabel)}
            name="subcontractorCountryCode"
            onValueChange={(option) => onChange(option?.value ?? null)}
            options={countryOptions}
            resultError={resultError}
            value={selectedOption}
        />
    );
}

export type ConcessionSubcontractingContractFormValues = {
    readonly id: string;
    readonly status: ConcessionSubcontractingContractStatus;
    readonly contractNumber: string;
    readonly signedDate: Date;
    readonly providedToConcedentDate: Date;
    readonly effectiveDate: Date;
    readonly termInMonths: number;
    readonly subcontractorName: string;
    readonly subcontractorCountryCode: string | null;
    readonly subcontractorRegister: string | null;
    readonly subcontractorRegistrationNumber: string | null;
    readonly subcontractorNamedInApplication: boolean | null;
    readonly activityIds: readonly string[];
};

export function ConcessionSubcontractingContractForm({
    concessionId,
    basePath,
    activityOptions,
    contract,
}: {
    readonly concessionId: string;
    readonly basePath: string;
    readonly activityOptions: readonly NkrComboboxOption[];
    readonly contract: ConcessionSubcontractingContractFormValues | null;
}) {
    const t = useTranslator();
    const router = useRouter();

    const [status, setStatus] = useState<
        ConcessionSubcontractingContractStatus | ""
    >(contract?.status ?? "");
    const [contractNumber, setContractNumber] = useState(
        contract?.contractNumber ?? "",
    );
    const [signedDate, setSignedDate] = useState<Date | null>(
        contract?.signedDate ?? null,
    );
    const [providedToConcedentDate, setProvidedToConcedentDate] =
        useState<Date | null>(contract?.providedToConcedentDate ?? null);
    const [effectiveDate, setEffectiveDate] = useState<Date | null>(
        contract?.effectiveDate ?? null,
    );
    const [termInMonths, setTermInMonths] = useState(
        contract ? String(contract.termInMonths) : "",
    );
    const [subcontractorName, setSubcontractorName] = useState(
        contract?.subcontractorName ?? "",
    );
    const [subcontractorCountryCode, setSubcontractorCountryCode] = useState<
        string | null
    >(contract?.subcontractorCountryCode ?? null);
    const [subcontractorRegister, setSubcontractorRegister] = useState(
        contract?.subcontractorRegister ?? "",
    );
    const [
        subcontractorRegistrationNumber,
        setSubcontractorRegistrationNumber,
    ] = useState(contract?.subcontractorRegistrationNumber ?? "");
    const [
        subcontractorNamedInApplication,
        setSubcontractorNamedInApplication,
    ] = useState<boolean | null>(
        contract?.subcontractorNamedInApplication ?? null,
    );
    const [activityIds, setActivityIds] = useState<string[]>([
        ...(contract?.activityIds ?? []),
    ]);

    const isLocked = useAwaitingEnrichmentLock();
    const [isPending, startTransition] = useTransition();
    const [error, setError] = useState<ResultError | null>(null);
    const [isDirty, setIsDirty] = useState(false);
    const { isDialogOpen, confirmDiscard, keepEditing } =
        useUnsavedChangesGuard({ isDirty });

    function edit<T>(set: (value: T) => void, value: T) {
        setIsDirty(true);
        set(value);
    }

    function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setError(null);

        const input = {
            concessionId,
            // An unselected status ("") is sent through as-is when a required
            // field is left blank; the server's zod validation rejects it and
            // returns a field error, exactly like every other required field.
            status: status as ConcessionSubcontractingContractStatus,
            contractNumber,
            signedDate,
            providedToConcedentDate,
            effectiveDate,
            termInMonths: parseDecimalInput(termInMonths),
            subcontractorName,
            subcontractorCountryCode,
            subcontractorRegister:
                subcontractorRegister.trim() === ""
                    ? null
                    : subcontractorRegister.trim(),
            subcontractorRegistrationNumber:
                subcontractorRegistrationNumber.trim() === ""
                    ? null
                    : subcontractorRegistrationNumber.trim(),
            subcontractorNamedInApplication,
            activityIds,
        };

        startTransition(async () => {
            const result = contract
                ? await updateConcessionSubcontractingContractAction({
                      ...input,
                      contractId: contract.id,
                  })
                : await createConcessionSubcontractingContractAction(input);

            if (!result.isSuccess) {
                setError(result.error);
                formValidationService.showToastError(result.error, t, true);
                return;
            }

            setIsDirty(false);
            toast.success(t(contract ? labels.updated : labels.created));
            router.push(basePath);
        });
    }

    const hasActivityOptions = activityOptions.length > 0;

    const yesNoOptions = [
        { value: "yes", label: t(str.concessions.basicData.yes) },
        { value: "no", label: t(str.concessions.basicData.no) },
    ];

    return (
        <NkrForm
            className="grid gap-6"
            error={error}
            noValidate
            onSubmit={handleSubmit}
        >
            <FieldSet disabled={isPending || isLocked}>
                <NkrTextInput
                    characterLimit={
                        ConcessionSubcontractingContractNumberMaxLength
                    }
                    label={t(labels.contractNumberLabel)}
                    name="contractNumber"
                    onChange={(event) =>
                        edit(setContractNumber, event.target.value)
                    }
                    required
                    resultError={error}
                    showRequiredMark
                    value={contractNumber}
                />
                <NkrSelect
                    label={t(labels.statusLabel)}
                    name="status"
                    onValueChange={(value) =>
                        edit(
                            setStatus,
                            (value ?? "") as
                                | ConcessionSubcontractingContractStatus
                                | "",
                        )
                    }
                    options={Object.values(
                        ConcessionSubcontractingContractStatus,
                    ).map((value) => ({
                        value,
                        label: t(
                            getConcessionSubcontractingContractStatusLabel(
                                value,
                            ),
                        ),
                    }))}
                    required
                    resultError={error}
                    showRequiredMark
                    value={status}
                />
                <NkrDatePicker
                    labelNode={t(labels.signedDateLabel)}
                    name="signedDate"
                    onValueChange={(date) => edit(setSignedDate, date ?? null)}
                    required
                    resultError={error}
                    showRequiredMark
                    value={signedDate}
                />
                <NkrDatePicker
                    labelNode={t(labels.providedToConcedentDateLabel)}
                    name="providedToConcedentDate"
                    onValueChange={(date) =>
                        edit(setProvidedToConcedentDate, date ?? null)
                    }
                    required
                    resultError={error}
                    showRequiredMark
                    value={providedToConcedentDate}
                />
                <NkrDatePicker
                    labelNode={t(labels.effectiveDateLabel)}
                    name="effectiveDate"
                    onValueChange={(date) =>
                        edit(setEffectiveDate, date ?? null)
                    }
                    required
                    resultError={error}
                    showRequiredMark
                    value={effectiveDate}
                />
                <NkrTextInput
                    inputMode="numeric"
                    label={t(labels.termLabel)}
                    name="termInMonths"
                    onChange={(event) =>
                        edit(setTermInMonths, event.target.value)
                    }
                    onKeyDown={(event) => restrictNumericKeyDown(event)}
                    required
                    resultError={error}
                    showRequiredMark
                    type="text"
                    value={termInMonths}
                />
                <NkrMultiCombobox
                    description={
                        hasActivityOptions
                            ? undefined
                            : t(labels.noActivitiesDescription)
                    }
                    disabled={!hasActivityOptions}
                    label={t(labels.activitiesLabel)}
                    name="activityIds"
                    onValuesChange={(values) => edit(setActivityIds, values)}
                    options={activityOptions}
                    placeholder={
                        hasActivityOptions
                            ? undefined
                            : t(labels.noActivitiesPlaceholder)
                    }
                    resultError={error}
                    values={activityIds}
                />
                <FieldSet>
                    <FieldLegend>{t(labels.subcontractorLegend)}</FieldLegend>
                    <NkrTextInput
                        characterLimit={
                            ConcessionSubcontractingSubcontractorNameMaxLength
                        }
                        label={t(labels.subcontractorNameLabel)}
                        name="subcontractorName"
                        onChange={(event) =>
                            edit(setSubcontractorName, event.target.value)
                        }
                        required
                        resultError={error}
                        showRequiredMark
                        value={subcontractorName}
                    />
                    <SubcontractorCountryCombobox
                        disabled={isPending || isLocked}
                        onChange={(value) =>
                            edit(setSubcontractorCountryCode, value)
                        }
                        resultError={error}
                        value={subcontractorCountryCode}
                    />
                    <NkrTextInput
                        characterLimit={
                            ConcessionSubcontractingSubcontractorRegisterMaxLength
                        }
                        label={t(labels.subcontractorRegisterLabel)}
                        name="subcontractorRegister"
                        onChange={(event) =>
                            edit(setSubcontractorRegister, event.target.value)
                        }
                        resultError={error}
                        value={subcontractorRegister}
                    />
                    <NkrTextInput
                        characterLimit={
                            ConcessionSubcontractingSubcontractorRegistrationNumberMaxLength
                        }
                        label={t(labels.subcontractorRegistrationNumberLabel)}
                        name="subcontractorRegistrationNumber"
                        onChange={(event) =>
                            edit(
                                setSubcontractorRegistrationNumber,
                                event.target.value,
                            )
                        }
                        resultError={error}
                        value={subcontractorRegistrationNumber}
                    />
                    <NkrRadioGroup
                        disabled={isPending || isLocked}
                        label={t(labels.subcontractorNamedInApplicationLabel)}
                        onValueChange={(value) =>
                            edit(
                                setSubcontractorNamedInApplication,
                                value === "yes",
                            )
                        }
                        options={yesNoOptions}
                        resultError={error}
                        value={booleanToRadioValue(
                            subcontractorNamedInApplication,
                        )}
                    />
                </FieldSet>
            </FieldSet>
            <div className="flex justify-end">
                <AwaitingEnrichmentLockTooltip isLocked={isLocked}>
                    <Button disabled={isPending || isLocked} type="submit">
                        {t(labels.save)}
                    </Button>
                </AwaitingEnrichmentLockTooltip>
            </div>
            <NkrUnsavedChangesDialog
                onDiscardAction={confirmDiscard}
                onKeepEditingAction={keepEditing}
                open={isDialogOpen}
            />
        </NkrForm>
    );
}
