"use client";

import { useCallback, useMemo, useState } from "react";

import {
    formValidationService,
    toFieldNameIssuePaths,
    useConfirmedSubmit,
    useFormAction,
} from "@/building-blocks/application/forms";
import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { StringType } from "@/building-blocks/domain/string-type";
import { useFieldError } from "@/components/forms/form-error-context";
import { NkrForm } from "@/components/forms/nkr-form";
import { NkrTextInput } from "@/components/forms/nkr-input";
import { NkrRadioGroup } from "@/components/forms/nkr-radio-group";
import { NkrRowRemoveButton } from "@/components/forms/nkr-row-remove-button";
import { NkrSelect } from "@/components/forms/nkr-select";
import { NkrTextarea } from "@/components/forms/nkr-textarea";
import { Button } from "@/components/ui/button";
import { FieldError, FieldLegend, FieldSet } from "@/components/ui/field";
import { Separator } from "@/components/ui/separator";
import { DecisionDataResetConfirmationDialog } from "../../../components/decision-data-reset-confirmation-dialog";
import type { TerminationDecisionView } from "../application/get-termination-decision-view/get-termination-decision-view";
import { updateTerminationDecisionInitialDataAction } from "../application/update-termination-decision-initial-data/update-termination-decision-initial-data.action";
import type { UpdateTerminationDecisionInitialDataFormInput } from "../application/update-termination-decision-initial-data/update-termination-decision-initial-data.validation";
import {
    isValidNewProcedureOpeningNoticeType,
    NewProcedureOpeningNoticeType,
} from "../domain/new-procedure-opening-notice-type";
import {
    isValidRepeatProcedureConditionType,
    RepeatProcedureConditionType,
} from "../domain/repeat-procedure-condition-type";
import { TerminationDecisionStatus } from "../domain/termination-decision-status";
import {
    isValidTerminationDecisionType,
    TerminationDecisionType,
} from "../domain/termination-decision-type";
import {
    getAvailableTerminationLegalBases,
    isValidTerminationLegalBasis,
    type TerminationLegalBasis,
} from "../domain/termination-legal-basis";
import {
    newProcedureOpeningNoticeTypeKeyword,
    repeatProcedureConditionTypeKeyword,
    terminationDecisionTypeKeyword,
    terminationLegalBasisKeyword,
} from "./termination-decision-keywords";

const approvalResettingStatuses: readonly TerminationDecisionStatus[] = [
    TerminationDecisionStatus.SentForApproval,
    TerminationDecisionStatus.Approved,
    TerminationDecisionStatus.ReadyForSign,
];

const BOOLEAN_TRUE = "true";
const BOOLEAN_FALSE = "false";

type ContractEntryConditionRow = {
    readonly key: string;
    readonly condition: string;
    readonly term: string;
};

type ChangeRow = {
    readonly key: string;
    readonly sectionReference: string;
    readonly oldText: string;
    readonly newText: string;
};

type DispositiveItemRow = {
    readonly key: string;
    readonly value: string;
};

type FormState = {
    readonly terminationDecisionType: TerminationDecisionType | null;
    readonly terminationLegalBasis: TerminationLegalBasis | null;
    readonly additionalLegalBasis: string;
    readonly factualCircumstances: string;
    readonly motives: string;
    readonly dispositiveItems: readonly DispositiveItemRow[];
    readonly newProcedureConcessionName: string;
    readonly newProcedureOpeningNoticeType: NewProcedureOpeningNoticeType | null;
    readonly hasContractEntryConditions: string | null;
    readonly contractEntryConditions: readonly ContractEntryConditionRow[];
    readonly repeatProcedureConditionType: RepeatProcedureConditionType | null;
    readonly openingNoticeChanges: readonly ChangeRow[];
    readonly documentationChanges: readonly ChangeRow[];
};

function toBooleanValue(value: boolean | null): string | null {
    if (value === null) {
        return null;
    }

    return value ? BOOLEAN_TRUE : BOOLEAN_FALSE;
}

function initialState(
    decision: TerminationDecisionView["decision"],
): FormState {
    return {
        terminationDecisionType: decision.terminationDecisionType,
        terminationLegalBasis: decision.terminationLegalBasis,
        additionalLegalBasis: decision.additionalLegalBasis ?? "",
        factualCircumstances: decision.factualCircumstances ?? "",
        motives: decision.motives ?? "",
        dispositiveItems: decision.additionalDispositiveItems.map(
            (item, index) => ({ key: `item-${index}`, value: item }),
        ),
        newProcedureConcessionName: decision.newProcedureConcessionName ?? "",
        newProcedureOpeningNoticeType: decision.newProcedureOpeningNoticeType,
        hasContractEntryConditions: toBooleanValue(
            decision.hasContractEntryConditions,
        ),
        contractEntryConditions: decision.contractEntryConditions.map(
            (condition, index) => ({
                key: `condition-${index}`,
                condition: condition.condition,
                term: condition.term,
            }),
        ),
        repeatProcedureConditionType: decision.repeatProcedureConditionType,
        openingNoticeChanges: decision.openingNoticeChanges.map(
            (change, index) => ({
                key: `notice-change-${index}`,
                sectionReference: change.noticeSectionReference,
                oldText: change.oldText,
                newText: change.newText,
            }),
        ),
        documentationChanges: decision.documentationChanges.map(
            (change, index) => ({
                key: `documentation-change-${index}`,
                sectionReference: change.documentSectionReference,
                oldText: change.oldText,
                newText: change.newText,
            }),
        ),
    };
}

export function TerminationDecisionInitialDataForm({
    decision,
    disabled = false,
    readOnly = false,
}: {
    readonly decision: TerminationDecisionView["decision"];
    readonly disabled?: boolean;
    readonly readOnly?: boolean;
}) {
    const t = useTranslator();
    const [state, setState] = useState<FormState>(() => initialState(decision));

    const isNewProcedure =
        state.terminationDecisionType ===
        TerminationDecisionType.TerminateAndNewProcedure;
    const isRepeatProcedure =
        state.terminationDecisionType ===
        TerminationDecisionType.TerminateAndRepeatProcedure;
    const requiresApprovedChanges =
        isRepeatProcedure &&
        state.repeatProcedureConditionType ===
            RepeatProcedureConditionType.WithApprovedChanges;

    const buildInput =
        useCallback((): UpdateTerminationDecisionInitialDataFormInput => {
            const decisionType = state.terminationDecisionType;
            const forNewProcedure =
                decisionType ===
                TerminationDecisionType.TerminateAndNewProcedure;
            const forRepeatProcedure =
                decisionType ===
                TerminationDecisionType.TerminateAndRepeatProcedure;
            const hasContractEntryConditions =
                state.hasContractEntryConditions === null
                    ? null
                    : state.hasContractEntryConditions === BOOLEAN_TRUE;
            const withApprovedChanges =
                state.repeatProcedureConditionType ===
                RepeatProcedureConditionType.WithApprovedChanges;

            return {
                terminationDecisionId: decision.id,
                terminationDecisionType: decisionType,
                terminationLegalBasis: state.terminationLegalBasis,
                additionalLegalBasis: emptyToNull(state.additionalLegalBasis),
                factualCircumstances: emptyToNull(state.factualCircumstances),
                motives: emptyToNull(state.motives),
                additionalDispositiveItems: state.dispositiveItems.map(
                    (row) => row.value,
                ),
                newProcedureConcessionName: forNewProcedure
                    ? emptyToNull(state.newProcedureConcessionName)
                    : null,
                newProcedureOpeningNoticeType: forNewProcedure
                    ? state.newProcedureOpeningNoticeType
                    : null,
                hasContractEntryConditions: forNewProcedure
                    ? hasContractEntryConditions
                    : null,
                contractEntryConditions:
                    forNewProcedure && hasContractEntryConditions === true
                        ? state.contractEntryConditions.map((row) => ({
                              condition: row.condition,
                              term: row.term,
                          }))
                        : [],
                repeatProcedureConditionType: forRepeatProcedure
                    ? state.repeatProcedureConditionType
                    : null,
                openingNoticeChanges:
                    forRepeatProcedure && withApprovedChanges
                        ? state.openingNoticeChanges.map((row) => ({
                              noticeSectionReference: row.sectionReference,
                              oldText: row.oldText,
                              newText: row.newText,
                          }))
                        : [],
                documentationChanges:
                    forRepeatProcedure && withApprovedChanges
                        ? state.documentationChanges.map((row) => ({
                              documentSectionReference: row.sectionReference,
                              oldText: row.oldText,
                              newText: row.newText,
                          }))
                        : [],
            };
        }, [state, decision.id]);

    const { isPending, formProps } =
        useFormAction<UpdateTerminationDecisionInitialDataFormInput>({
            action: async (input) =>
                toFieldNameIssuePaths(
                    await updateTerminationDecisionInitialDataAction(input),
                ),
            successMessage: str.procedures.decision.saved,
            toInputAction: buildInput,
        });
    const submitConfirmation = useConfirmedSubmit(
        formProps.onSubmit,
        approvalResettingStatuses.includes(decision.status),
    );

    const decisionTypeOptions = useMemo(
        () =>
            Object.values(TerminationDecisionType).map((type) => ({
                value: type,
                label: t(terminationDecisionTypeKeyword(type)),
            })),
        [t],
    );

    // The selectable bases narrow with the chosen termination type, so the list
    // is recomputed as the user switches type rather than filtered on submit.
    const legalBasisOptions = useMemo(
        () =>
            getAvailableTerminationLegalBases({
                terminationDecisionType: state.terminationDecisionType,
                isProcedureAboveEuropeanThreshold:
                    decision.isForProcedureAboveEuropeanThreshold,
                isOpenProcedure: decision.isForOpenProcedure,
            }).map((basis) => ({
                value: basis,
                label: t(terminationLegalBasisKeyword(basis)),
            })),
        [
            state.terminationDecisionType,
            decision.isForProcedureAboveEuropeanThreshold,
            decision.isForOpenProcedure,
            t,
        ],
    );

    const openingNoticeTypeOptions = useMemo(
        () =>
            Object.values(NewProcedureOpeningNoticeType).map((noticeType) => ({
                value: noticeType,
                label: t(newProcedureOpeningNoticeTypeKeyword(noticeType)),
            })),
        [t],
    );

    const repeatConditionOptions = useMemo(
        () =>
            Object.values(RepeatProcedureConditionType).map(
                (conditionType) => ({
                    value: conditionType,
                    label: t(
                        repeatProcedureConditionTypeKeyword(conditionType),
                    ),
                }),
            ),
        [t],
    );

    const yesNoOptions = useMemo(
        () => [
            { value: BOOLEAN_TRUE, label: t(str.procedures.basicData.yes) },
            { value: BOOLEAN_FALSE, label: t(str.procedures.basicData.no) },
        ],
        [t],
    );

    const setField = useCallback(
        <TField extends keyof FormState>(
            field: TField,
            value: FormState[TField],
        ) => setState((current) => ({ ...current, [field]: value })),
        [],
    );

    const addDispositiveItem = useCallback(() => {
        setState((current) => ({
            ...current,
            dispositiveItems: [
                ...current.dispositiveItems,
                { key: crypto.randomUUID(), value: "" },
            ],
        }));
    }, []);

    const removeDispositiveItem = useCallback((key: string) => {
        setState((current) => ({
            ...current,
            dispositiveItems: current.dispositiveItems.filter(
                (row) => row.key !== key,
            ),
        }));
    }, []);

    const updateDispositiveItem = useCallback((key: string, value: string) => {
        setState((current) => ({
            ...current,
            dispositiveItems: current.dispositiveItems.map((row) =>
                row.key === key ? { ...row, value } : row,
            ),
        }));
    }, []);

    const addContractEntryCondition = useCallback(() => {
        setState((current) => ({
            ...current,
            contractEntryConditions: [
                ...current.contractEntryConditions,
                { key: crypto.randomUUID(), condition: "", term: "" },
            ],
        }));
    }, []);

    const removeContractEntryCondition = useCallback((key: string) => {
        setState((current) => ({
            ...current,
            contractEntryConditions: current.contractEntryConditions.filter(
                (row) => row.key !== key,
            ),
        }));
    }, []);

    const updateContractEntryCondition = useCallback(
        (key: string, field: "condition" | "term", value: string) => {
            setState((current) => ({
                ...current,
                contractEntryConditions: current.contractEntryConditions.map(
                    (row) =>
                        row.key === key ? { ...row, [field]: value } : row,
                ),
            }));
        },
        [],
    );

    const addChange = useCallback(
        (field: "openingNoticeChanges" | "documentationChanges") => {
            setState((current) => ({
                ...current,
                [field]: [
                    ...current[field],
                    {
                        key: crypto.randomUUID(),
                        sectionReference: "",
                        oldText: "",
                        newText: "",
                    },
                ],
            }));
        },
        [],
    );

    const removeChange = useCallback(
        (
            field: "openingNoticeChanges" | "documentationChanges",
            key: string,
        ) => {
            setState((current) => ({
                ...current,
                [field]: current[field].filter((row) => row.key !== key),
            }));
        },
        [],
    );

    const updateChange = useCallback(
        (
            field: "openingNoticeChanges" | "documentationChanges",
            key: string,
            property: "sectionReference" | "oldText" | "newText",
            value: string,
        ) => {
            setState((current) => ({
                ...current,
                [field]: current[field].map((row) =>
                    row.key === key ? { ...row, [property]: value } : row,
                ),
            }));
        },
        [],
    );

    return (
        <NkrForm
            className="grid gap-6"
            {...formProps}
            onSubmit={submitConfirmation.onSubmit}
        >
            <FieldSet disabled={disabled}>
                <div className="grid gap-6">
                    <NkrSelect
                        disabled={disabled}
                        label={t(
                            str.procedures.terminationDecision.initialData
                                .decisionType,
                        )}
                        name="terminationDecisionType"
                        onValueChange={(value) =>
                            setState((current) => ({
                                ...current,
                                terminationDecisionType:
                                    value !== null &&
                                    isValidTerminationDecisionType(value)
                                        ? value
                                        : null,
                                // The narrowed basis list may no longer hold
                                // the current selection, so it is cleared
                                // rather than silently submitted as invalid.
                                terminationLegalBasis: null,
                            }))
                        }
                        options={decisionTypeOptions}
                        placeholder={t(
                            str.procedures.terminationDecision.initialData
                                .decisionTypePlaceholder,
                        )}
                        showRequiredMark
                        value={state.terminationDecisionType ?? ""}
                    />

                    <FieldSet>
                        <FieldLegend>
                            {t(
                                str.procedures.decision.initialData
                                    .legalBasisTitle,
                            )}
                        </FieldLegend>
                        <NkrSelect
                            disabled={disabled}
                            label={t(
                                str.procedures.terminationDecision.initialData
                                    .legalBasis,
                            )}
                            name="terminationLegalBasis"
                            onValueChange={(value) =>
                                setField(
                                    "terminationLegalBasis",
                                    value !== null &&
                                        isValidTerminationLegalBasis(value)
                                        ? value
                                        : null,
                                )
                            }
                            options={legalBasisOptions}
                            placeholder={t(
                                str.procedures.terminationDecision.initialData
                                    .legalBasisPlaceholder,
                            )}
                            showRequiredMark
                            value={state.terminationLegalBasis ?? ""}
                        />
                        <div className="sm:w-1/2">
                            <NkrTextarea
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
                                    setField(
                                        "additionalLegalBasis",
                                        event.target.value,
                                    )
                                }
                                value={state.additionalLegalBasis}
                            />
                        </div>
                    </FieldSet>

                    <NkrTextarea
                        characterLimit={StringType.Text4000}
                        label={t(
                            str.procedures.terminationDecision.initialData
                                .factualCircumstances,
                        )}
                        name="factualCircumstances"
                        onChange={(event) =>
                            setField("factualCircumstances", event.target.value)
                        }
                        showRequiredMark
                        value={state.factualCircumstances}
                    />

                    {isNewProcedure && (
                        <>
                            <Separator />
                            <FieldSet>
                                <FieldLegend>
                                    {t(
                                        str.procedures.terminationDecision
                                            .newProcedure.sectionTitle,
                                    )}
                                </FieldLegend>
                                <NkrTextarea
                                    characterLimit={StringType.Text1000}
                                    label={t(
                                        str.procedures.terminationDecision
                                            .newProcedure.concessionName,
                                    )}
                                    name="newProcedureConcessionName"
                                    onChange={(event) =>
                                        setField(
                                            "newProcedureConcessionName",
                                            event.target.value,
                                        )
                                    }
                                    showRequiredMark
                                    value={state.newProcedureConcessionName}
                                />
                                <div className="sm:w-1/2">
                                    <NkrSelect
                                        disabled={disabled}
                                        label={t(
                                            str.procedures.terminationDecision
                                                .newProcedure.openingNoticeType,
                                        )}
                                        name="newProcedureOpeningNoticeType"
                                        onValueChange={(value) =>
                                            setField(
                                                "newProcedureOpeningNoticeType",
                                                value !== null &&
                                                    isValidNewProcedureOpeningNoticeType(
                                                        value,
                                                    )
                                                    ? value
                                                    : null,
                                            )
                                        }
                                        options={openingNoticeTypeOptions}
                                        placeholder={t(
                                            str.procedures.terminationDecision
                                                .newProcedure
                                                .openingNoticeTypePlaceholder,
                                        )}
                                        showRequiredMark
                                        value={
                                            state.newProcedureOpeningNoticeType ??
                                            ""
                                        }
                                    />
                                </div>
                                <NkrRadioGroup
                                    disabled={disabled}
                                    label={t(
                                        str.procedures.terminationDecision
                                            .newProcedure
                                            .hasContractEntryConditions,
                                    )}
                                    name="hasContractEntryConditions"
                                    onValueChange={(value) =>
                                        setField(
                                            "hasContractEntryConditions",
                                            value,
                                        )
                                    }
                                    options={yesNoOptions}
                                    showRequiredMark
                                    value={state.hasContractEntryConditions}
                                />

                                {state.hasContractEntryConditions ===
                                    BOOLEAN_TRUE && (
                                    <FieldSet>
                                        <div className="flex items-center justify-between gap-4">
                                            <FieldLegend>
                                                {t(
                                                    str.procedures
                                                        .terminationDecision
                                                        .newProcedure
                                                        .contractEntryConditions,
                                                )}
                                            </FieldLegend>
                                            <Button
                                                color="blue"
                                                disabled={disabled}
                                                emphasis="secondary"
                                                onClick={
                                                    addContractEntryCondition
                                                }
                                                size="sm"
                                                type="button"
                                            >
                                                {t(
                                                    str.procedures
                                                        .terminationDecision
                                                        .newProcedure
                                                        .addContractEntryCondition,
                                                )}
                                            </Button>
                                        </div>
                                        <div className="grid gap-3">
                                            {state.contractEntryConditions.map(
                                                (row, index) => (
                                                    <div
                                                        className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-start"
                                                        key={row.key}
                                                    >
                                                        <NkrTextInput
                                                            characterLimit={
                                                                StringType.Text4000
                                                            }
                                                            label={t(
                                                                str.procedures
                                                                    .terminationDecision
                                                                    .newProcedure
                                                                    .condition,
                                                            )}
                                                            name={`contractEntryConditions.${index}.condition`}
                                                            onChange={(event) =>
                                                                updateContractEntryCondition(
                                                                    row.key,
                                                                    "condition",
                                                                    event.target
                                                                        .value,
                                                                )
                                                            }
                                                            value={
                                                                row.condition
                                                            }
                                                        />
                                                        <NkrTextInput
                                                            characterLimit={
                                                                StringType.Text4000
                                                            }
                                                            label={t(
                                                                str.procedures
                                                                    .terminationDecision
                                                                    .newProcedure
                                                                    .term,
                                                            )}
                                                            name={`contractEntryConditions.${index}.term`}
                                                            onChange={(event) =>
                                                                updateContractEntryCondition(
                                                                    row.key,
                                                                    "term",
                                                                    event.target
                                                                        .value,
                                                                )
                                                            }
                                                            value={row.term}
                                                        />
                                                        <RemoveRowButton
                                                            disabled={disabled}
                                                            label={
                                                                str.procedures
                                                                    .terminationDecision
                                                                    .newProcedure
                                                                    .removeContractEntryCondition
                                                            }
                                                            onRemoveAction={() =>
                                                                removeContractEntryCondition(
                                                                    row.key,
                                                                )
                                                            }
                                                        />
                                                    </div>
                                                ),
                                            )}
                                        </div>
                                        <RowsError name="contractEntryConditions" />
                                    </FieldSet>
                                )}
                            </FieldSet>
                        </>
                    )}

                    {isRepeatProcedure && (
                        <>
                            <Separator />
                            <FieldSet>
                                <FieldLegend>
                                    {t(
                                        str.procedures.terminationDecision
                                            .repeatProcedure.sectionTitle,
                                    )}
                                </FieldLegend>
                                <NkrRadioGroup
                                    disabled={disabled}
                                    label={t(
                                        str.procedures.terminationDecision
                                            .repeatProcedure.conditionType,
                                    )}
                                    name="repeatProcedureConditionType"
                                    onValueChange={(value) =>
                                        setField(
                                            "repeatProcedureConditionType",
                                            isValidRepeatProcedureConditionType(
                                                value,
                                            )
                                                ? value
                                                : null,
                                        )
                                    }
                                    options={repeatConditionOptions}
                                    showRequiredMark
                                    value={state.repeatProcedureConditionType}
                                />

                                {requiresApprovedChanges && (
                                    <>
                                        <p className="text-sm text-muted-foreground">
                                            {t(
                                                str.procedures
                                                    .terminationDecision
                                                    .repeatProcedure
                                                    .allowedChangesInstruction,
                                            )}
                                        </p>
                                        <ChangesFieldSet
                                            addLabel={
                                                str.procedures
                                                    .terminationDecision
                                                    .repeatProcedure.addChange
                                            }
                                            characterLimit={StringType.Text4000}
                                            disabled={disabled}
                                            name="openingNoticeChanges"
                                            onAddAction={() =>
                                                addChange(
                                                    "openingNoticeChanges",
                                                )
                                            }
                                            onRemoveAction={(key) =>
                                                removeChange(
                                                    "openingNoticeChanges",
                                                    key,
                                                )
                                            }
                                            onUpdateAction={(
                                                key,
                                                property,
                                                value,
                                            ) =>
                                                updateChange(
                                                    "openingNoticeChanges",
                                                    key,
                                                    property,
                                                    value,
                                                )
                                            }
                                            rows={state.openingNoticeChanges}
                                            title={
                                                str.procedures
                                                    .terminationDecision
                                                    .repeatProcedure
                                                    .openingNoticeChanges
                                            }
                                        />
                                        <ChangesFieldSet
                                            addLabel={
                                                str.procedures
                                                    .terminationDecision
                                                    .repeatProcedure.addChange
                                            }
                                            characterLimit={StringType.Text4000}
                                            disabled={disabled}
                                            name="documentationChanges"
                                            onAddAction={() =>
                                                addChange(
                                                    "documentationChanges",
                                                )
                                            }
                                            onRemoveAction={(key) =>
                                                removeChange(
                                                    "documentationChanges",
                                                    key,
                                                )
                                            }
                                            onUpdateAction={(
                                                key,
                                                property,
                                                value,
                                            ) =>
                                                updateChange(
                                                    "documentationChanges",
                                                    key,
                                                    property,
                                                    value,
                                                )
                                            }
                                            rows={state.documentationChanges}
                                            title={
                                                str.procedures
                                                    .terminationDecision
                                                    .repeatProcedure
                                                    .documentationChanges
                                            }
                                        />
                                    </>
                                )}
                            </FieldSet>
                        </>
                    )}

                    <Separator />

                    <FieldSet>
                        <div className="flex items-center justify-between gap-4">
                            <FieldLegend>
                                {t(
                                    str.procedures.terminationDecision
                                        .initialData.dispositiveItems,
                                )}
                            </FieldLegend>
                            <Button
                                color="blue"
                                disabled={disabled}
                                emphasis="secondary"
                                onClick={addDispositiveItem}
                                size="sm"
                                type="button"
                            >
                                {t(
                                    str.procedures.terminationDecision
                                        .initialData.addDispositiveItem,
                                )}
                            </Button>
                        </div>
                        <div className="grid gap-3">
                            {state.dispositiveItems.map((row, index) => (
                                <div
                                    className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start"
                                    key={row.key}
                                >
                                    <NkrTextInput
                                        characterLimit={StringType.Text4000}
                                        label={t(
                                            str.procedures.terminationDecision
                                                .initialData.dispositiveItem,
                                        )}
                                        name={`additionalDispositiveItems.${index}`}
                                        onChange={(event) =>
                                            updateDispositiveItem(
                                                row.key,
                                                event.target.value,
                                            )
                                        }
                                        value={row.value}
                                    />
                                    <RemoveRowButton
                                        disabled={disabled}
                                        label={
                                            str.procedures.terminationDecision
                                                .initialData
                                                .removeDispositiveItem
                                        }
                                        onRemoveAction={() =>
                                            removeDispositiveItem(row.key)
                                        }
                                    />
                                </div>
                            ))}
                        </div>
                    </FieldSet>

                    <NkrTextarea
                        characterLimit={StringType.Text4000}
                        label={t(
                            str.procedures.terminationDecision.initialData
                                .motives,
                        )}
                        name="motives"
                        onChange={(event) =>
                            setField("motives", event.target.value)
                        }
                        showRequiredMark
                        value={state.motives}
                    />
                </div>
            </FieldSet>

            {!readOnly && (
                <div className="flex justify-end">
                    <Button
                        color="blue"
                        disabled={disabled || isPending}
                        type="submit"
                    >
                        {t(str.procedures.decision.save)}
                    </Button>
                </div>
            )}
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

function ChangesFieldSet({
    title,
    addLabel,
    name,
    rows,
    characterLimit,
    disabled,
    onAddAction,
    onRemoveAction,
    onUpdateAction,
}: {
    readonly title: Keyword;
    readonly addLabel: Keyword;
    readonly name: "openingNoticeChanges" | "documentationChanges";
    readonly rows: readonly ChangeRow[];
    readonly characterLimit: number;
    readonly disabled: boolean;
    readonly onAddAction: () => void;
    readonly onRemoveAction: (key: string) => void;
    readonly onUpdateAction: (
        key: string,
        property: "sectionReference" | "oldText" | "newText",
        value: string,
    ) => void;
}) {
    const t = useTranslator();
    const isNoticeChanges = name === "openingNoticeChanges";
    const sectionReferenceField = isNoticeChanges
        ? "noticeSectionReference"
        : "documentSectionReference";
    const sectionReferenceLabel = isNoticeChanges
        ? str.procedures.terminationDecision.repeatProcedure
              .noticeSectionReference
        : str.procedures.terminationDecision.repeatProcedure
              .documentSectionReference;

    return (
        <FieldSet>
            <div className="flex items-center justify-between gap-4">
                <FieldLegend>{t(title)}</FieldLegend>
                <Button
                    color="blue"
                    disabled={disabled}
                    emphasis="secondary"
                    onClick={onAddAction}
                    size="sm"
                    type="button"
                >
                    {t(addLabel)}
                </Button>
            </div>
            <div className="grid gap-3">
                {rows.map((row, index) => (
                    <div
                        className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-start"
                        key={row.key}
                    >
                        <NkrTextInput
                            characterLimit={characterLimit}
                            label={t(sectionReferenceLabel)}
                            name={`${name}.${index}.${sectionReferenceField}`}
                            onChange={(event) =>
                                onUpdateAction(
                                    row.key,
                                    "sectionReference",
                                    event.target.value,
                                )
                            }
                            value={row.sectionReference}
                        />
                        <NkrTextInput
                            characterLimit={characterLimit}
                            label={t(
                                str.procedures.terminationDecision
                                    .repeatProcedure.oldText,
                            )}
                            name={`${name}.${index}.oldText`}
                            onChange={(event) =>
                                onUpdateAction(
                                    row.key,
                                    "oldText",
                                    event.target.value,
                                )
                            }
                            value={row.oldText}
                        />
                        <NkrTextInput
                            characterLimit={characterLimit}
                            label={t(
                                str.procedures.terminationDecision
                                    .repeatProcedure.newText,
                            )}
                            name={`${name}.${index}.newText`}
                            onChange={(event) =>
                                onUpdateAction(
                                    row.key,
                                    "newText",
                                    event.target.value,
                                )
                            }
                            value={row.newText}
                        />
                        <RemoveRowButton
                            disabled={disabled}
                            label={
                                str.procedures.terminationDecision
                                    .repeatProcedure.removeChange
                            }
                            onRemoveAction={() => onRemoveAction(row.key)}
                        />
                    </div>
                ))}
            </div>
            <RowsError name={name} />
        </FieldSet>
    );
}

function RemoveRowButton({
    label,
    disabled,
    onRemoveAction,
}: {
    readonly label: Keyword;
    readonly disabled: boolean;
    readonly onRemoveAction: () => void;
}) {
    const t = useTranslator();

    return (
        <NkrRowRemoveButton
            disabled={disabled}
            label={t(label)}
            onRemove={onRemoveAction}
        />
    );
}

// The empty-list "at least one row" errors carry the collection path, which
// matches no rendered input, so they must be surfaced here rather than on a
// field control.
function RowsError({ name }: { readonly name: string }) {
    const t = useTranslator();
    const error = useFieldError();
    const message = formValidationService.getFieldValidationError(
        error,
        name,
        t,
    );

    if (!message) {
        return null;
    }

    return <FieldError>{message}</FieldError>;
}

function emptyToNull(value: string): string | null {
    return value.trim() === "" ? null : value.trim();
}
