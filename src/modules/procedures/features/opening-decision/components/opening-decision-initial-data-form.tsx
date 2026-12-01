"use client";

import { useCallback, useMemo, useState } from "react";

import {
    formValidationService,
    toFieldNameIssuePaths,
    useConfirmedSubmit,
    useFormAction,
} from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { StringType } from "@/building-blocks/domain/string-type";
import { NkrReadOnlyFieldValue } from "@/components/common/nkr-field-value";
import { useFieldError } from "@/components/forms/form-error-context";
import { NkrForm } from "@/components/forms/nkr-form";
import { NkrTextInput } from "@/components/forms/nkr-input";
import { NkrRadioGroup } from "@/components/forms/nkr-radio-group";
import { NkrRowRemoveButton } from "@/components/forms/nkr-row-remove-button";
import { NkrSelect } from "@/components/forms/nkr-select";
import { NkrTextarea } from "@/components/forms/nkr-textarea";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FieldError, FieldLegend, FieldSet } from "@/components/ui/field";
import { Separator } from "@/components/ui/separator";
import { DecisionDataResetConfirmationDialog } from "../../../components/decision-data-reset-confirmation-dialog";
import type { OpeningDecisionView } from "../application/get-opening-decision-view/get-opening-decision-view";
import { updateOpeningDecisionInitialDataAction } from "../application/update-opening-decision-initial-data/update-opening-decision-initial-data.action";
import type { UpdateOpeningDecisionInitialDataFormInput } from "../application/update-opening-decision-initial-data/update-opening-decision-initial-data.validation";
import { OpeningDecisionAnnouncementType } from "../domain/opening-decision-announcement-type";
import { OpeningDecisionStatus } from "../domain/opening-decision-status";

const approvalResettingStatuses: readonly OpeningDecisionStatus[] = [
    OpeningDecisionStatus.SentForApproval,
    OpeningDecisionStatus.Approved,
    OpeningDecisionStatus.ReadyForSign,
];

const BOOLEAN_TRUE = "true";
const BOOLEAN_FALSE = "false";

type EntryConditionRow = {
    readonly key: string;
    readonly conditionText: string;
    readonly term: string;
};

type OperativeClauseRow = {
    readonly key: string;
    readonly value: string;
};

type FormState = {
    readonly announcementType: string | null;
    readonly additionalLegalBasis: string;
    readonly hasEntryConditions: string | null;
    readonly entryConditions: readonly EntryConditionRow[];
    readonly operativeClauses: readonly OperativeClauseRow[];
};

function announcementTypeKeyword(type: OpeningDecisionAnnouncementType) {
    switch (type) {
        case OpeningDecisionAnnouncementType.ConcessionNotice:
            return str.procedures.decision.initialData.announcementTypes
                .concessionNotice;
        case OpeningDecisionAnnouncementType.PriorInformation:
            return str.procedures.decision.initialData.announcementTypes
                .priorInformation;
        case OpeningDecisionAnnouncementType.National:
            return str.procedures.decision.initialData.announcementTypes
                .national;
    }
}

function toBooleanValue(value: boolean | null): string | null {
    if (value === null) {
        return null;
    }

    return value ? BOOLEAN_TRUE : BOOLEAN_FALSE;
}

function initialState(decision: OpeningDecisionView["decision"]): FormState {
    return {
        announcementType: decision.announcementType,
        additionalLegalBasis: decision.additionalLegalBasis ?? "",
        hasEntryConditions: toBooleanValue(decision.hasEntryConditions),
        entryConditions: decision.entryConditions.map((condition, index) => ({
            key: `condition-${index}`,
            conditionText: condition.conditionText,
            term: condition.term,
        })),
        operativeClauses: decision.additionalOperativeClauses.map(
            (clause, index) => ({ key: `clause-${index}`, value: clause }),
        ),
    };
}

export function OpeningDecisionInitialDataForm({
    decision,
    disabled = false,
}: {
    readonly decision: OpeningDecisionView["decision"];
    readonly disabled?: boolean;
}) {
    const t = useTranslator();
    const [state, setState] = useState<FormState>(() => initialState(decision));

    const buildInput =
        useCallback((): UpdateOpeningDecisionInitialDataFormInput => {
            const hasEntryConditions =
                state.hasEntryConditions === null
                    ? null
                    : state.hasEntryConditions === BOOLEAN_TRUE;
            return {
                openingDecisionId: decision.id,
                announcementType: state.announcementType,
                additionalLegalBasis:
                    state.additionalLegalBasis.trim() === ""
                        ? null
                        : state.additionalLegalBasis.trim(),
                hasEntryConditions,
                entryConditions:
                    hasEntryConditions === true
                        ? state.entryConditions.map((row) => ({
                              conditionText: row.conditionText,
                              term: row.term,
                          }))
                        : [],
                additionalOperativeClauses: state.operativeClauses.map(
                    (row) => row.value,
                ),
            };
        }, [state, decision.id]);

    const { isPending, formProps } =
        useFormAction<UpdateOpeningDecisionInitialDataFormInput>({
            action: async (input) =>
                toFieldNameIssuePaths(
                    await updateOpeningDecisionInitialDataAction(input),
                ),
            successMessage: str.procedures.decision.saved,
            toInputAction: buildInput,
        });
    const submitConfirmation = useConfirmedSubmit(
        formProps.onSubmit,
        approvalResettingStatuses.includes(decision.status),
    );

    const announcementTypeOptions = useMemo(
        () =>
            decision.allowedAnnouncementTypes.map((type) => ({
                value: type,
                label: t(announcementTypeKeyword(type)),
            })),
        [decision.allowedAnnouncementTypes, t],
    );

    const yesNoOptions = useMemo(
        () => [
            { value: BOOLEAN_TRUE, label: t(str.procedures.basicData.yes) },
            { value: BOOLEAN_FALSE, label: t(str.procedures.basicData.no) },
        ],
        [t],
    );

    const addEntryCondition = useCallback(() => {
        setState((current) => ({
            ...current,
            entryConditions: [
                ...current.entryConditions,
                {
                    key: crypto.randomUUID(),
                    conditionText: "",
                    term: "",
                },
            ],
        }));
    }, []);

    const removeEntryCondition = useCallback((key: string) => {
        setState((current) => ({
            ...current,
            entryConditions: current.entryConditions.filter(
                (row) => row.key !== key,
            ),
        }));
    }, []);

    const updateEntryCondition = useCallback(
        (key: string, field: "conditionText" | "term", value: string) => {
            setState((current) => ({
                ...current,
                entryConditions: current.entryConditions.map((row) =>
                    row.key === key ? { ...row, [field]: value } : row,
                ),
            }));
        },
        [],
    );

    const addOperativeClause = useCallback(() => {
        setState((current) => ({
            ...current,
            operativeClauses: [
                ...current.operativeClauses,
                { key: crypto.randomUUID(), value: "" },
            ],
        }));
    }, []);

    const removeOperativeClause = useCallback((key: string) => {
        setState((current) => ({
            ...current,
            operativeClauses: current.operativeClauses.filter(
                (row) => row.key !== key,
            ),
        }));
    }, []);

    const updateOperativeClause = useCallback((key: string, value: string) => {
        setState((current) => ({
            ...current,
            operativeClauses: current.operativeClauses.map((row) =>
                row.key === key ? { ...row, value } : row,
            ),
        }));
    }, []);

    return (
        <NkrForm
            className="grid gap-6"
            {...formProps}
            onSubmit={submitConfirmation.onSubmit}
        >
            <FieldSet disabled={disabled}>
                <div className="grid gap-6">
                    <FieldSet>
                        <FieldLegend>
                            {t(
                                str.procedures.decision.initialData
                                    .legalBasisTitle,
                            )}
                        </FieldLegend>
                        <p className="text-sm text-muted-foreground">
                            {decision.legalBasisBase}
                        </p>
                        <p className="text-sm text-muted-foreground">
                            {decision.legalBasisArt17}
                        </p>
                        <div className="sm:w-1/2">
                            <NkrTextarea
                                autoComplete="off"
                                characterLimit={StringType.Text500}
                                description={t(
                                    str.procedures.decision.initialData
                                        .additionalLegalBasisHint,
                                )}
                                label={t(
                                    str.procedures.decision.initialData
                                        .additionalLegalBasis,
                                )}
                                name="additionalLegalBasis"
                                onChange={(event) =>
                                    setState((current) => ({
                                        ...current,
                                        additionalLegalBasis:
                                            event.target.value,
                                    }))
                                }
                                value={state.additionalLegalBasis}
                            />
                        </div>
                    </FieldSet>

                    <div className="sm:w-1/2">
                        <NkrSelect
                            disabled={disabled}
                            showRequiredMark
                            label={t(
                                str.procedures.decision.initialData
                                    .announcementType,
                            )}
                            name="announcementType"
                            onValueChange={(value) =>
                                setState((current) => ({
                                    ...current,
                                    announcementType: value
                                        ? String(value)
                                        : null,
                                }))
                            }
                            options={announcementTypeOptions}
                            placeholder={t(
                                str.procedures.decision.initialData
                                    .announcementTypePlaceholder,
                            )}
                            value={state.announcementType ?? ""}
                        />
                    </div>

                    <div className="flex items-start gap-2 text-sm">
                        <Checkbox
                            aria-labelledby="approves-documentation-label"
                            checked
                            disabled
                        />
                        <span id="approves-documentation-label">
                            {decision.approvesDocumentation}
                        </span>
                    </div>

                    <NkrRadioGroup
                        showRequiredMark
                        disabled={disabled}
                        label={t(
                            str.procedures.decision.initialData
                                .hasEntryConditions,
                        )}
                        name="hasEntryConditions"
                        onValueChange={(value) =>
                            setState((current) => ({
                                ...current,
                                hasEntryConditions: value,
                            }))
                        }
                        options={yesNoOptions}
                        value={state.hasEntryConditions}
                    />

                    {state.hasEntryConditions === BOOLEAN_TRUE && (
                        <FieldSet>
                            <div className="flex items-center justify-between gap-4">
                                <FieldLegend>
                                    {t(
                                        str.procedures.decision.initialData
                                            .entryConditions,
                                    )}
                                </FieldLegend>
                                <Button
                                    color="blue"
                                    disabled={disabled}
                                    emphasis="secondary"
                                    onClick={addEntryCondition}
                                    size="sm"
                                    type="button"
                                >
                                    {t(
                                        str.procedures.decision.initialData
                                            .addEntryCondition,
                                    )}
                                </Button>
                            </div>
                            <div className="grid gap-3">
                                {state.entryConditions.map((row, index) => (
                                    <div
                                        className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-start"
                                        key={row.key}
                                    >
                                        <NkrTextInput
                                            autoComplete="off"
                                            characterLimit={StringType.Text4000}
                                            label={t(
                                                str.procedures.decision
                                                    .initialData.conditionText,
                                            )}
                                            name={`entryConditions.${index}.conditionText`}
                                            onChange={(event) =>
                                                updateEntryCondition(
                                                    row.key,
                                                    "conditionText",
                                                    event.target.value,
                                                )
                                            }
                                            value={row.conditionText}
                                        />
                                        <NkrTextInput
                                            autoComplete="off"
                                            characterLimit={StringType.Text4000}
                                            label={t(
                                                str.procedures.decision
                                                    .initialData.term,
                                            )}
                                            name={`entryConditions.${index}.term`}
                                            onChange={(event) =>
                                                updateEntryCondition(
                                                    row.key,
                                                    "term",
                                                    event.target.value,
                                                )
                                            }
                                            value={row.term}
                                        />
                                        <NkrRowRemoveButton
                                            disabled={disabled}
                                            label={t(
                                                str.procedures.decision
                                                    .initialData
                                                    .removeEntryCondition,
                                            )}
                                            onRemove={() =>
                                                removeEntryCondition(row.key)
                                            }
                                        />
                                    </div>
                                ))}
                            </div>
                            <EntryConditionsError />
                        </FieldSet>
                    )}

                    {state.hasEntryConditions === BOOLEAN_TRUE && <Separator />}

                    <FieldSet>
                        <div className="flex items-center justify-between gap-4">
                            <FieldLegend>
                                {t(
                                    str.procedures.decision.initialData
                                        .operativeClauses,
                                )}
                            </FieldLegend>
                            <Button
                                color="blue"
                                disabled={disabled}
                                emphasis="secondary"
                                onClick={addOperativeClause}
                                size="sm"
                                type="button"
                            >
                                {t(
                                    str.procedures.decision.initialData
                                        .addOperativeClause,
                                )}
                            </Button>
                        </div>
                        <div className="grid gap-3">
                            {state.operativeClauses.map((row, index) => (
                                <div
                                    className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start"
                                    key={row.key}
                                >
                                    <NkrTextInput
                                        autoComplete="off"
                                        characterLimit={StringType.Text4000}
                                        label={t(
                                            str.procedures.decision.initialData
                                                .operativeClause,
                                        )}
                                        name={`additionalOperativeClauses.${index}`}
                                        onChange={(event) =>
                                            updateOperativeClause(
                                                row.key,
                                                event.target.value,
                                            )
                                        }
                                        value={row.value}
                                    />
                                    <NkrRowRemoveButton
                                        disabled={disabled}
                                        label={t(
                                            str.procedures.decision.initialData
                                                .removeOperativeClause,
                                        )}
                                        onRemove={() =>
                                            removeOperativeClause(row.key)
                                        }
                                    />
                                </div>
                            ))}
                        </div>
                    </FieldSet>

                    <NkrReadOnlyFieldValue
                        label={t(
                            str.procedures.decision.initialData.appealText,
                        )}
                        value={decision.appealText}
                    />
                </div>
            </FieldSet>

            <div className="flex justify-end">
                <Button
                    color="blue"
                    disabled={disabled || isPending}
                    type="submit"
                >
                    {t(str.procedures.decision.save)}
                </Button>
            </div>
            <DecisionDataResetConfirmationDialog
                description={
                    str.procedures.decision.dataReset.approvalConfirmDescription
                }
                onCancelAction={submitConfirmation.cancel}
                onConfirmAction={submitConfirmation.confirm}
                open={submitConfirmation.isConfirmationOpen}
            />
        </NkrForm>
    );
}

// The empty-list "at least one condition" error carries the path
// `["entryConditions"]`, which matches no rendered input, so it must be surfaced
// here rather than on a field control.
function EntryConditionsError() {
    const t = useTranslator();
    const error = useFieldError();
    const message = formValidationService.getFieldValidationError(
        error,
        "entryConditions",
        t,
    );

    if (!message) {
        return null;
    }

    return <FieldError>{message}</FieldError>;
}
