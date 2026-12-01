"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import {
    formatDecimal,
    parseDecimalInput,
} from "@/building-blocks/application/format";
import {
    formValidationService,
    restrictNumericKeyDown,
    toFieldNameIssuePaths,
    useUnsavedChangesGuard,
} from "@/building-blocks/application/forms";
import {
    str,
    useLocale,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { createUuid } from "@/building-blocks/domain/ids";
import { failureKind, type ResultError } from "@/building-blocks/domain/result";
import {
    AwaitingEnrichmentLockTooltip,
    useAwaitingEnrichmentLock,
} from "@/components/common/awaiting-enrichment-lock";
import { NkrConfirmationDialog } from "@/components/dialogs/nkr-confirmation-dialog";
import { NkrUnsavedChangesDialog } from "@/components/dialogs/nkr-unsaved-changes-dialog";
import { NkrForm } from "@/components/forms/nkr-form";
import { NkrTextInput } from "@/components/forms/nkr-input";
import { NkrRadioGroup } from "@/components/forms/nkr-radio-group";
import { NkrTextarea } from "@/components/forms/nkr-textarea";
import { Button } from "@/components/ui/button";
import { FieldSet } from "@/components/ui/field";
import { getConcessionSubcontractingListUsageAction } from "../application/get-concession-subcontracting-list-usage/get-concession-subcontracting-list-usage.action";
import { updateConcessionSubcontractingInfoAction } from "../application/update-concession-subcontracting-info/update-concession-subcontracting-info.action";
import { ConcessionSubcontractingConditionsMaxLength } from "../domain/concession-subcontracting";
import { ConcessionSubcontractingActivityValueMaxLength } from "../domain/concession-subcontracting-activity";
import type {
    ConcessionSubcontractingContractUsage,
    ConcessionSubcontractingListEntryView,
} from "../infrastructure/concession-subcontracting-read-only-repository";
import {
    ConcessionSubcontractingListFields,
    type ConcessionSubcontractingListRow,
} from "./concession-subcontracting-list-fields";

const labels = str.concessions.subcontracting;

const invalidSharePercentageError: ResultError = {
    kind: failureKind.validation,
    messageKeyword: str.core.validation.invalidNumber,
    issues: [
        {
            path: ["subcontractedSharePercentage"],
            messageKeyword: str.core.validation.invalidNumber,
        },
    ],
};

function isUnparsableDecimal(raw: string): boolean {
    return raw.trim() !== "" && parseDecimalInput(raw) === null;
}

function booleanToRadioValue(value: boolean | null): string | null {
    if (value === null) {
        return null;
    }

    return value ? "yes" : "no";
}

function radioValueToBoolean(value: string): boolean {
    return value === "yes";
}

function toRows(
    entries: readonly ConcessionSubcontractingListEntryView[],
): ConcessionSubcontractingListRow[] {
    return entries.map((entry) => ({
        key: entry.id,
        id: entry.id,
        value: entry.value,
    }));
}

function removedIds(
    saved: readonly ConcessionSubcontractingListEntryView[],
    rows: readonly ConcessionSubcontractingListRow[],
): string[] {
    const keptIds = new Set(rows.map((row) => row.id));
    return saved
        .filter((entry) => !keptIds.has(entry.id))
        .map((entry) => entry.id);
}

function useListRows(
    initial: readonly ConcessionSubcontractingListEntryView[],
    onEdit: () => void,
) {
    const [rows, setRows] = useState(() => toRows(initial));

    return {
        rows,
        reset: (entries: readonly ConcessionSubcontractingListEntryView[]) =>
            setRows(toRows(entries)),
        add: () => {
            onEdit();
            setRows((current) => [
                ...current,
                { key: createUuid(), id: null, value: "" },
            ]);
        },
        update: (key: string, value: string) => {
            onEdit();
            setRows((current) =>
                current.map((row) =>
                    row.key === key ? { ...row, value } : row,
                ),
            );
        },
        remove: (key: string) => {
            onEdit();
            setRows((current) => current.filter((row) => row.key !== key));
        },
    };
}

export function ConcessionSubcontractingInfoForm({
    concessionId,
    conditionsOnSubcontracting,
    participantDeclaredSubcontractorsInApplication,
    applicationSpecifiesNamedSubcontractors,
    subcontractedSharePercentage,
    activities,
}: {
    readonly concessionId: string;
    readonly conditionsOnSubcontracting: string | null;
    readonly participantDeclaredSubcontractorsInApplication: boolean | null;
    readonly applicationSpecifiesNamedSubcontractors: boolean | null;
    readonly subcontractedSharePercentage: number | null;
    readonly activities: readonly ConcessionSubcontractingListEntryView[];
}) {
    const t = useTranslator();
    const locale = useLocale();
    const [isDirty, setIsDirty] = useState(false);
    const markDirty = () => setIsDirty(true);
    const [conditions, setConditions] = useState(
        conditionsOnSubcontracting ?? "",
    );
    const [participantDeclared, setParticipantDeclared] = useState(
        participantDeclaredSubcontractorsInApplication,
    );
    const [applicationSpecifies, setApplicationSpecifies] = useState(
        applicationSpecifiesNamedSubcontractors,
    );
    const [sharePercentage, setSharePercentage] = useState(() =>
        formatDecimal(subcontractedSharePercentage, locale),
    );
    const activityRows = useListRows(activities, markDirty);
    const [savedActivities, setSavedActivities] = useState(activities);
    const [affectedContracts, setAffectedContracts] = useState<
        readonly ConcessionSubcontractingContractUsage[]
    >([]);
    const [error, setError] = useState<ResultError | null>(null);
    const isLocked = useAwaitingEnrichmentLock();
    const [isPending, startTransition] = useTransition();
    const { isDialogOpen, confirmDiscard, keepEditing } =
        useUnsavedChangesGuard({ isDirty });

    function save() {
        setAffectedContracts([]);
        startTransition(async () => {
            const result = toFieldNameIssuePaths(
                await updateConcessionSubcontractingInfoAction({
                    concessionId,
                    conditionsOnSubcontracting:
                        conditions.trim() === "" ? null : conditions.trim(),
                    participantDeclaredSubcontractorsInApplication:
                        participantDeclared,
                    applicationSpecifiesNamedSubcontractors:
                        applicationSpecifies,
                    subcontractedSharePercentage:
                        parseDecimalInput(sharePercentage),
                    activities: activityRows.rows.map(({ id, value }) => ({
                        id,
                        value,
                    })),
                }),
            );

            if (!result.isSuccess) {
                setError(result.error);
                formValidationService.showToastError(result.error, t, true);
                return;
            }

            setError(null);
            setIsDirty(false);
            setSavedActivities(result.value.activities);
            activityRows.reset(result.value.activities);
            toast.success(t(labels.info.saved));
        });
    }

    // Removing an activity drops it off every contract that selected it, so the
    // officer confirms that cascade before the save goes through.
    function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (isUnparsableDecimal(sharePercentage)) {
            setError(invalidSharePercentageError);
            formValidationService.showToastError(
                invalidSharePercentageError,
                t,
                true,
            );
            return;
        }

        const activityIds = removedIds(savedActivities, activityRows.rows);
        if (activityIds.length === 0) {
            save();
            return;
        }

        startTransition(async () => {
            const usageResult =
                await getConcessionSubcontractingListUsageAction({
                    concessionId,
                    activityIds,
                });
            if (!usageResult.isSuccess) {
                formValidationService.showToastError(usageResult.error, t);
                return;
            }

            if (usageResult.value.length === 0) {
                save();
                return;
            }

            setAffectedContracts(usageResult.value);
        });
    }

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
            <div className="pb-2">
                <h2 className="font-semibold text-lg">
                    {t(labels.info.title)}
                </h2>
            </div>
            <FieldSet disabled={isPending || isLocked}>
                <NkrTextarea
                    characterLimit={ConcessionSubcontractingConditionsMaxLength}
                    label={t(labels.info.conditionsLabel)}
                    maxLength={ConcessionSubcontractingConditionsMaxLength}
                    name="conditionsOnSubcontracting"
                    onChange={(event) => {
                        markDirty();
                        setConditions(event.target.value);
                    }}
                    rows={4}
                    value={conditions}
                />
                <NkrRadioGroup
                    disabled={isPending || isLocked}
                    label={t(labels.info.participantDeclaredLabel)}
                    name="participantDeclaredSubcontractorsInApplication"
                    onValueChange={(value) => {
                        markDirty();
                        setParticipantDeclared(radioValueToBoolean(value));
                    }}
                    options={yesNoOptions}
                    value={booleanToRadioValue(participantDeclared)}
                />
                <NkrTextInput
                    endAddon="%"
                    inputMode="decimal"
                    label={t(labels.info.sharePercentageLabel)}
                    name="subcontractedSharePercentage"
                    onChange={(event) => {
                        markDirty();
                        setSharePercentage(event.target.value);
                    }}
                    onKeyDown={(event) =>
                        restrictNumericKeyDown(event, { allowDecimal: true })
                    }
                    type="text"
                    value={sharePercentage}
                />
                <ConcessionSubcontractingListFields
                    addLabel={labels.activities.add}
                    disabled={isPending || isLocked}
                    heading={labels.activities.heading}
                    maxLength={ConcessionSubcontractingActivityValueMaxLength}
                    name="activities"
                    onAdd={activityRows.add}
                    onRemove={activityRows.remove}
                    onUpdate={activityRows.update}
                    removeLabel={labels.activities.remove}
                    rows={activityRows.rows}
                    valueLabel={labels.activities.value}
                />
                <NkrRadioGroup
                    disabled={isPending || isLocked}
                    label={t(labels.info.applicationSpecifiesLabel)}
                    name="applicationSpecifiesNamedSubcontractors"
                    onValueChange={(value) => {
                        markDirty();
                        setApplicationSpecifies(radioValueToBoolean(value));
                    }}
                    options={yesNoOptions}
                    value={booleanToRadioValue(applicationSpecifies)}
                />
            </FieldSet>
            <div className="flex justify-end">
                <AwaitingEnrichmentLockTooltip isLocked={isLocked}>
                    <Button disabled={isPending || isLocked} type="submit">
                        {t(labels.info.save)}
                    </Button>
                </AwaitingEnrichmentLockTooltip>
            </div>
            {affectedContracts.length > 0 && (
                <NkrConfirmationDialog
                    confirm={{
                        color: "red",
                        labelKeyword: labels.deleteWarning.confirm,
                        onClick: save,
                    }}
                    description={labels.deleteWarning.description}
                    onOpenChangeAction={(nextOpen) => {
                        if (!nextOpen) {
                            setAffectedContracts([]);
                        }
                    }}
                    open
                    title={labels.deleteWarning.title}
                >
                    <ul className="ml-4 list-disc text-sm">
                        {affectedContracts.map((entry) => (
                            <li key={entry.contractId}>
                                {entry.contractNumber}
                            </li>
                        ))}
                    </ul>
                </NkrConfirmationDialog>
            )}
            <NkrUnsavedChangesDialog
                onDiscardAction={confirmDiscard}
                onKeepEditingAction={keepEditing}
                open={isDialogOpen}
            />
        </NkrForm>
    );
}
