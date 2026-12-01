"use client";

import { useCallback, useMemo, useState } from "react";

import {
    formatDate,
    formatDecimal,
    parseDecimalInput,
} from "@/building-blocks/application/format";
import {
    formValidationService,
    restrictNumericKeyDown,
    toFieldNameIssuePaths,
    useConfirmedSubmit,
    useFormAction,
} from "@/building-blocks/application/forms";
import {
    type Keyword,
    str,
    useLocale,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import type { CultureType } from "@/building-blocks/domain/culture-type";
import { countries } from "@/building-blocks/domain/nomenclatures";
import { StringType } from "@/building-blocks/domain/string-type";
import { NkrReadOnlyFieldValue } from "@/components/common/nkr-field-value";
import { useFieldError } from "@/components/forms/form-error-context";
import {
    NkrCombobox,
    type NkrComboboxOption,
} from "@/components/forms/nkr-combobox";
import { NkrDatePicker } from "@/components/forms/nkr-date-picker";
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
import type { ConcessionaireSelectionDecisionView } from "../application/get-concessionaire-selection-decision-view/get-concessionaire-selection-decision-view";
import { updateConcessionaireSelectionDecisionDataAction } from "../application/update-concessionaire-selection-decision-data/update-concessionaire-selection-decision-data.action";
import type { UpdateConcessionaireSelectionDecisionDataFormInput } from "../application/update-concessionaire-selection-decision-data/update-concessionaire-selection-decision-data.validation";
import { ConcessionaireSelectionDecisionKind } from "../domain/concessionaire-selection-decision-kind";
import { ConcessionaireSelectionDecisionStatus } from "../domain/concessionaire-selection-decision-status";
import {
    ContractSigningSubject,
    isValidContractSigningSubject,
} from "../domain/contract-signing-subject";
import {
    isValidSecondRankAwardReason,
    SecondRankAwardReason,
} from "../domain/second-rank-award-reason";

const BOOLEAN_TRUE = "true";
const BOOLEAN_FALSE = "false";

const data = str.procedures.concessionaireSelectionDecision.data;

const countryOptions: readonly NkrComboboxOption[] = countries.all.map(
    (country) => ({
        value: country.id,
        label: country.name,
    }),
);

type TextRow = {
    readonly key: string;
    readonly value: string;
};

type GroupMemberRow = {
    readonly key: string;
    readonly name: string;
    readonly registrationData: string;
};

type FormState = {
    readonly additionalLegalBasis: string;
    readonly commissionProtocolNumber: string;
    readonly commissionProtocolDate: Date | null;
    readonly commissionAppointmentAct: string;
    readonly otherFactualCircumstances: string;
    readonly participantName: string;
    readonly participantRegistrationData: string;
    readonly participantNationality: string | null;
    readonly participantIsGroup: string;
    readonly groupMembers: readonly GroupMemberRow[];
    readonly groupRepresentative: string;
    readonly technicalFunctionalRequirements: readonly TextRow[];
    readonly concessionValue: string;
    readonly otherFinancialEconomicRequirements: readonly TextRow[];
    readonly legalRequirements: readonly TextRow[];
    readonly secondRankAwardReason: string | null;
    readonly improvementConditionRequired: string;
    readonly improvementConditions: string;
    readonly contractSigningSubject: string | null;
    readonly contractSigningTermDays: string;
    readonly dispositiveItems: readonly TextRow[];
    readonly motives: string;
    readonly signatoryName: string;
};

type DecisionView = ConcessionaireSelectionDecisionView["decision"];

type TextRowField =
    | "technicalFunctionalRequirements"
    | "otherFinancialEconomicRequirements"
    | "legalRequirements"
    | "dispositiveItems";

function toTextRows(values: readonly string[], prefix: string): TextRow[] {
    return values.map((value, index) => ({
        key: `${prefix}-${index}`,
        value,
    }));
}

function toRequiredTextRows(
    values: readonly string[],
    prefix: string,
): TextRow[] {
    return values.length === 0
        ? [{ key: `${prefix}-0`, value: "" }]
        : toTextRows(values, prefix);
}

function emptyToNull(value: string): string | null {
    const text = value.trim();
    return text === "" ? null : text;
}

function isFilledRow(row: TextRow): boolean {
    return row.value.trim() !== "";
}

function toRowValues(rows: readonly TextRow[]): string[] {
    return rows.filter(isFilledRow).map((row) => row.value.trim());
}

function toSubmittedRowIndexes(
    rows: readonly TextRow[],
): readonly (number | null)[] {
    let nextIndex = 0;
    return rows.map((row) => (isFilledRow(row) ? nextIndex++ : null));
}

function toBooleanValue(value: boolean | null): string {
    if (value === null) {
        return "";
    }

    return value ? BOOLEAN_TRUE : BOOLEAN_FALSE;
}

function initialState(decision: DecisionView, locale: CultureType): FormState {
    const participant = decision.awardedParticipant;

    return {
        additionalLegalBasis: decision.additionalLegalBasis ?? "",
        commissionProtocolNumber: decision.commissionProtocolNumber ?? "",
        commissionProtocolDate: decision.commissionProtocolDate,
        commissionAppointmentAct: decision.commissionAppointmentAct ?? "",
        otherFactualCircumstances: decision.otherFactualCircumstances ?? "",
        participantName: participant?.name ?? "",
        participantRegistrationData: participant?.registrationData ?? "",
        participantNationality: participant?.nationality ?? null,
        participantIsGroup: participant?.isGroup ? BOOLEAN_TRUE : BOOLEAN_FALSE,
        groupMembers: (participant?.groupMembers ?? []).map(
            (member, index) => ({
                key: `member-${index}`,
                name: member.name,
                registrationData: member.registrationData,
            }),
        ),
        groupRepresentative: participant?.groupRepresentative ?? "",
        technicalFunctionalRequirements: toRequiredTextRows(
            decision.technicalFunctionalRequirements,
            "technical",
        ),
        concessionValue: formatDecimal(decision.concessionValue, locale),
        otherFinancialEconomicRequirements: toTextRows(
            decision.otherFinancialEconomicRequirements,
            "financial",
        ),
        legalRequirements: toRequiredTextRows(
            decision.legalRequirements,
            "legal",
        ),
        secondRankAwardReason: decision.secondRankAwardReason,
        improvementConditionRequired: toBooleanValue(
            decision.improvementConditionRequired,
        ),
        improvementConditions: decision.improvementConditions ?? "",
        contractSigningSubject: decision.contractSigningSubject,
        contractSigningTermDays: formatDecimal(
            decision.contractSigningTermDays,
            locale,
        ),
        dispositiveItems: toTextRows(
            decision.additionalDispositiveItems,
            "item",
        ),
        motives: decision.motives ?? "",
        signatoryName: decision.signatoryName ?? "",
    };
}

export function ConcessionaireSelectionDecisionDataForm({
    decision,
    disabled = false,
}: {
    readonly decision: DecisionView;
    readonly disabled?: boolean;
}) {
    const t = useTranslator();
    const locale = useLocale();
    const [state, setState] = useState<FormState>(() =>
        initialState(decision, locale),
    );

    const isSecondRanked =
        decision.kind === ConcessionaireSelectionDecisionKind.SecondRanked;
    const isGroup = state.participantIsGroup === BOOLEAN_TRUE;
    const improvementConditionRequired =
        state.improvementConditionRequired === BOOLEAN_TRUE;

    const buildInput =
        useCallback((): UpdateConcessionaireSelectionDecisionDataFormInput => {
            const common = {
                concessionaireSelectionDecisionId: decision.id,
                additionalLegalBasis: emptyToNull(state.additionalLegalBasis),
                otherFactualCircumstances: emptyToNull(
                    state.otherFactualCircumstances,
                ),
                awardedParticipant: {
                    name: state.participantName,
                    registrationData: state.participantRegistrationData,
                    nationality: state.participantNationality ?? "",
                    isGroup,
                    groupMembers: isGroup
                        ? state.groupMembers.map((row) => ({
                              name: row.name,
                              registrationData: row.registrationData,
                          }))
                        : [],
                    groupRepresentative: isGroup
                        ? emptyToNull(state.groupRepresentative)
                        : null,
                },
                technicalFunctionalRequirements: toRowValues(
                    state.technicalFunctionalRequirements,
                ),
                concessionValue: parseDecimalInput(state.concessionValue),
                otherFinancialEconomicRequirements: toRowValues(
                    state.otherFinancialEconomicRequirements,
                ),
                legalRequirements: toRowValues(state.legalRequirements),
                contractSigningSubject:
                    (state.contractSigningSubject as ContractSigningSubject | null) ??
                    null,
                contractSigningTermDays: parseDecimalInput(
                    state.contractSigningTermDays,
                ),
                additionalDispositiveItems: toRowValues(state.dispositiveItems),
                motives: state.motives,
                signatoryName: state.signatoryName,
            };

            if (isSecondRanked) {
                return {
                    ...common,
                    secondRankAwardReason:
                        (state.secondRankAwardReason as SecondRankAwardReason | null) ??
                        null,
                    improvementConditionRequired:
                        state.improvementConditionRequired === ""
                            ? null
                            : improvementConditionRequired,
                    improvementConditions: improvementConditionRequired
                        ? emptyToNull(state.improvementConditions)
                        : null,
                };
            }

            return {
                ...common,
                commissionProtocolNumber: state.commissionProtocolNumber,
                commissionProtocolDate: state.commissionProtocolDate,
                commissionAppointmentAct: state.commissionAppointmentAct,
            };
        }, [
            decision.id,
            improvementConditionRequired,
            isGroup,
            isSecondRanked,
            state,
        ]);

    const { isPending, formProps } =
        useFormAction<UpdateConcessionaireSelectionDecisionDataFormInput>({
            action: async (input) =>
                toFieldNameIssuePaths(
                    await updateConcessionaireSelectionDecisionDataAction(
                        input,
                    ),
                ),
            successMessage: str.procedures.decision.saved,
            toInputAction: buildInput,
        });
    const submitConfirmation = useConfirmedSubmit(
        formProps.onSubmit,
        decision.status === ConcessionaireSelectionDecisionStatus.ReadyForSign,
    );

    const yesNoOptions = useMemo(
        () => [
            { value: BOOLEAN_TRUE, label: t(str.procedures.basicData.yes) },
            { value: BOOLEAN_FALSE, label: t(str.procedures.basicData.no) },
        ],
        [t],
    );

    const contractSigningSubjectOptions = useMemo(
        () => [
            {
                value: ContractSigningSubject.AwardedParticipant,
                label: t(data.contractSigningSubjects.awardedParticipant),
            },
            {
                value: ContractSigningSubject.ProjectCompanyArt21,
                label: t(data.contractSigningSubjects.projectCompanyArt21),
            },
            {
                value: ContractSigningSubject.PublicPrivateCompanyArt22,
                label: t(
                    data.contractSigningSubjects.publicPrivateCompanyArt22,
                ),
            },
        ],
        [t],
    );

    const secondRankAwardReasonOptions = useMemo(
        () => [
            {
                value: SecondRankAwardReason.MissingEvidence,
                label: t(data.secondRankAwardReasons.missingEvidence),
            },
            {
                value: SecondRankAwardReason.RefusedContract,
                label: t(data.secondRankAwardReasons.refusedContract),
            },
        ],
        [t],
    );

    const addGroupMember = useCallback(() => {
        setState((current) => ({
            ...current,
            groupMembers: [
                ...current.groupMembers,
                { key: crypto.randomUUID(), name: "", registrationData: "" },
            ],
        }));
    }, []);

    const removeGroupMember = useCallback((key: string) => {
        setState((current) => ({
            ...current,
            groupMembers: current.groupMembers.filter((row) => row.key !== key),
        }));
    }, []);

    const updateGroupMember = useCallback(
        (key: string, field: "name" | "registrationData", value: string) => {
            setState((current) => ({
                ...current,
                groupMembers: current.groupMembers.map((row) =>
                    row.key === key ? { ...row, [field]: value } : row,
                ),
            }));
        },
        [],
    );

    const addTextRow = useCallback((field: TextRowField) => {
        setState((current) => ({
            ...current,
            [field]: [
                ...current[field],
                { key: crypto.randomUUID(), value: "" },
            ],
        }));
    }, []);

    const removeTextRow = useCallback((field: TextRowField, key: string) => {
        setState((current) => ({
            ...current,
            [field]: current[field].filter((row) => row.key !== key),
        }));
    }, []);

    const updateTextRow = useCallback(
        (field: TextRowField, key: string, value: string) => {
            setState((current) => ({
                ...current,
                [field]: current[field].map((row) =>
                    row.key === key ? { ...row, value } : row,
                ),
            }));
        },
        [],
    );

    const otherFactualCircumstancesField = (
        <NkrTextarea
            autoComplete="off"
            characterLimit={StringType.Text4000}
            label={t(data.otherFactualCircumstances)}
            name="otherFactualCircumstances"
            onChange={(event) =>
                setState((current) => ({
                    ...current,
                    otherFactualCircumstances: event.target.value,
                }))
            }
            rows={3}
            value={state.otherFactualCircumstances}
        />
    );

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
                        {decision.legalBasisArt17 ? (
                            <p className="text-sm text-muted-foreground">
                                {decision.legalBasisArt17}
                            </p>
                        ) : null}
                        <NkrReadOnlyFieldValue
                            label={t(
                                decision.isOpenedByRepeatTerminationDecision
                                    ? data.repeatOpeningDecisionReference
                                    : data.openingDecisionReference,
                            )}
                            value={formatDecisionReference(
                                decision.openingDecisionNumber,
                                decision.openingDecisionDate,
                            )}
                        />
                        {isSecondRanked && (
                            <NkrReadOnlyFieldValue
                                label={t(data.previousAwardDecision)}
                                value={formatDecisionReference(
                                    decision.previousAwardDecisionNumber,
                                    decision.previousAwardDecisionDate,
                                )}
                            />
                        )}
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

                    <Separator />

                    {isSecondRanked ? (
                        <FieldSet>
                            <FieldLegend>
                                {t(data.secondRankGroundTitle)}
                            </FieldLegend>
                            <NkrRadioGroup
                                disabled={disabled}
                                label={t(data.secondRankAwardReason)}
                                name="secondRankAwardReason"
                                onValueChange={(value) =>
                                    setState((current) => ({
                                        ...current,
                                        secondRankAwardReason:
                                            value !== null &&
                                            isValidSecondRankAwardReason(value)
                                                ? value
                                                : null,
                                    }))
                                }
                                options={secondRankAwardReasonOptions}
                                required
                                showRequiredMark
                                value={state.secondRankAwardReason}
                            />
                            {otherFactualCircumstancesField}
                        </FieldSet>
                    ) : (
                        <FieldSet>
                            <FieldLegend>{t(data.commissionTitle)}</FieldLegend>
                            <div className="grid gap-6 sm:grid-cols-2">
                                <NkrTextInput
                                    autoComplete="off"
                                    characterLimit={StringType.Text25}
                                    label={t(data.commissionProtocolNumber)}
                                    name="commissionProtocolNumber"
                                    onChange={(event) =>
                                        setState((current) => ({
                                            ...current,
                                            commissionProtocolNumber:
                                                event.target.value,
                                        }))
                                    }
                                    required
                                    showRequiredMark
                                    value={state.commissionProtocolNumber}
                                />
                                <NkrDatePicker
                                    label={data.commissionProtocolDate}
                                    name="commissionProtocolDate"
                                    onValueChange={(value) =>
                                        setState((current) => ({
                                            ...current,
                                            commissionProtocolDate:
                                                value ?? null,
                                        }))
                                    }
                                    required
                                    showRequiredMark
                                    value={state.commissionProtocolDate}
                                />
                            </div>
                            <NkrTextarea
                                autoComplete="off"
                                characterLimit={StringType.Text500}
                                description={t(
                                    data.commissionAppointmentActHint,
                                )}
                                label={t(data.commissionAppointmentAct)}
                                name="commissionAppointmentAct"
                                onChange={(event) =>
                                    setState((current) => ({
                                        ...current,
                                        commissionAppointmentAct:
                                            event.target.value,
                                    }))
                                }
                                required
                                rows={2}
                                showRequiredMark
                                value={state.commissionAppointmentAct}
                            />
                            {otherFactualCircumstancesField}
                        </FieldSet>
                    )}

                    <Separator />

                    <FieldSet>
                        <FieldLegend>{t(data.participantTitle)}</FieldLegend>
                        <div className="grid gap-6 sm:grid-cols-2">
                            <NkrTextInput
                                autoComplete="off"
                                characterLimit={StringType.Text250}
                                label={t(data.participantName)}
                                name="awardedParticipant.name"
                                onChange={(event) =>
                                    setState((current) => ({
                                        ...current,
                                        participantName: event.target.value,
                                    }))
                                }
                                required
                                showRequiredMark
                                value={state.participantName}
                            />
                            <NkrTextInput
                                autoComplete="off"
                                characterLimit={StringType.Text250}
                                label={t(data.participantRegistrationData)}
                                name="awardedParticipant.registrationData"
                                onChange={(event) =>
                                    setState((current) => ({
                                        ...current,
                                        participantRegistrationData:
                                            event.target.value,
                                    }))
                                }
                                required
                                showRequiredMark
                                value={state.participantRegistrationData}
                            />
                            <NkrCombobox
                                disabled={disabled}
                                emptyText={t(
                                    str.procedures.basicData.objectSection
                                        .noResults,
                                )}
                                label={t(data.participantNationality)}
                                name="awardedParticipant.nationality"
                                onValueChange={(
                                    option: NkrComboboxOption | null,
                                ) =>
                                    setState((current) => ({
                                        ...current,
                                        participantNationality:
                                            option?.value ?? null,
                                    }))
                                }
                                options={countryOptions}
                                placeholder={t(
                                    str.procedures.basicData.objectSection
                                        .searchPlaceholder,
                                )}
                                required
                                showRequiredMark
                                value={
                                    countryOptions.find(
                                        (option) =>
                                            option.value ===
                                            state.participantNationality,
                                    ) ?? null
                                }
                            />
                        </div>

                        <NkrRadioGroup
                            disabled={disabled}
                            label={t(data.participantIsGroup)}
                            name="awardedParticipant.isGroup"
                            onValueChange={(value) =>
                                setState((current) => ({
                                    ...current,
                                    participantIsGroup: value,
                                    groupMembers:
                                        value === BOOLEAN_TRUE
                                            ? current.groupMembers
                                            : [],
                                    groupRepresentative:
                                        value === BOOLEAN_TRUE
                                            ? current.groupRepresentative
                                            : "",
                                }))
                            }
                            options={yesNoOptions}
                            required
                            showRequiredMark
                            value={state.participantIsGroup}
                        />

                        {isGroup && (
                            <FieldSet>
                                <div className="flex items-center justify-between gap-4">
                                    <FieldLegend>
                                        {t(data.groupMembers)}
                                    </FieldLegend>
                                    <Button
                                        color="blue"
                                        disabled={disabled}
                                        emphasis="secondary"
                                        onClick={addGroupMember}
                                        size="sm"
                                        type="button"
                                    >
                                        {t(data.addGroupMember)}
                                    </Button>
                                </div>
                                <div className="grid gap-3">
                                    {state.groupMembers.map((row, index) => (
                                        <div
                                            className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-start"
                                            key={row.key}
                                        >
                                            <NkrTextInput
                                                autoComplete="off"
                                                characterLimit={
                                                    StringType.Text250
                                                }
                                                label={t(data.groupMemberName)}
                                                name={`awardedParticipant.groupMembers.${index}.name`}
                                                onChange={(event) =>
                                                    updateGroupMember(
                                                        row.key,
                                                        "name",
                                                        event.target.value,
                                                    )
                                                }
                                                value={row.name}
                                            />
                                            <NkrTextInput
                                                autoComplete="off"
                                                characterLimit={
                                                    StringType.Text250
                                                }
                                                label={t(
                                                    data.groupMemberRegistrationData,
                                                )}
                                                name={`awardedParticipant.groupMembers.${index}.registrationData`}
                                                onChange={(event) =>
                                                    updateGroupMember(
                                                        row.key,
                                                        "registrationData",
                                                        event.target.value,
                                                    )
                                                }
                                                value={row.registrationData}
                                            />
                                            <RemoveRowButton
                                                disabled={disabled}
                                                labelKeyword={
                                                    data.removeGroupMember
                                                }
                                                onRemoveAction={() =>
                                                    removeGroupMember(row.key)
                                                }
                                            />
                                        </div>
                                    ))}
                                </div>
                                <FieldIssue path="awardedParticipant.groupMembers" />
                                <div className="sm:w-1/2">
                                    <NkrTextInput
                                        autoComplete="off"
                                        characterLimit={StringType.Text250}
                                        label={t(data.groupRepresentative)}
                                        name="awardedParticipant.groupRepresentative"
                                        onChange={(event) =>
                                            setState((current) => ({
                                                ...current,
                                                groupRepresentative:
                                                    event.target.value,
                                            }))
                                        }
                                        required
                                        showRequiredMark
                                        value={state.groupRepresentative}
                                    />
                                </div>
                            </FieldSet>
                        )}
                    </FieldSet>

                    <Separator />

                    <FieldSet>
                        <FieldLegend>{t(data.requirementsTitle)}</FieldLegend>

                        <TextRowList
                            addLabelKeyword={
                                data.addTechnicalFunctionalRequirement
                            }
                            characterLimit={StringType.Text8000}
                            disabled={disabled}
                            fieldName="technicalFunctionalRequirements"
                            itemLabelKeyword={
                                data.technicalFunctionalRequirement
                            }
                            legendKeyword={data.technicalFunctionalRequirements}
                            onAddAction={() =>
                                addTextRow("technicalFunctionalRequirements")
                            }
                            onChangeAction={(key, value) =>
                                updateTextRow(
                                    "technicalFunctionalRequirements",
                                    key,
                                    value,
                                )
                            }
                            onRemoveAction={(key) =>
                                removeTextRow(
                                    "technicalFunctionalRequirements",
                                    key,
                                )
                            }
                            removeLabelKeyword={
                                data.removeTechnicalFunctionalRequirement
                            }
                            required
                            rows={state.technicalFunctionalRequirements}
                        />

                        <div className="sm:w-1/2">
                            <NkrTextInput
                                autoComplete="off"
                                description={t(data.concessionValueHint)}
                                inputMode="decimal"
                                label={t(data.concessionValue)}
                                name="concessionValue"
                                onChange={(event) =>
                                    setState((current) => ({
                                        ...current,
                                        concessionValue: event.target.value,
                                    }))
                                }
                                onKeyDown={(event) =>
                                    restrictNumericKeyDown(event, {
                                        allowDecimal: true,
                                    })
                                }
                                required
                                showRequiredMark
                                type="text"
                                value={state.concessionValue}
                            />
                        </div>

                        <TextRowList
                            addLabelKeyword={
                                data.addOtherFinancialEconomicRequirement
                            }
                            characterLimit={StringType.Text8000}
                            disabled={disabled}
                            fieldName="otherFinancialEconomicRequirements"
                            itemLabelKeyword={
                                data.otherFinancialEconomicRequirement
                            }
                            legendKeyword={
                                data.otherFinancialEconomicRequirements
                            }
                            onAddAction={() =>
                                addTextRow("otherFinancialEconomicRequirements")
                            }
                            onChangeAction={(key, value) =>
                                updateTextRow(
                                    "otherFinancialEconomicRequirements",
                                    key,
                                    value,
                                )
                            }
                            onRemoveAction={(key) =>
                                removeTextRow(
                                    "otherFinancialEconomicRequirements",
                                    key,
                                )
                            }
                            removeLabelKeyword={
                                data.removeOtherFinancialEconomicRequirement
                            }
                            rows={state.otherFinancialEconomicRequirements}
                        />

                        <TextRowList
                            addLabelKeyword={data.addLegalRequirement}
                            characterLimit={StringType.Text8000}
                            disabled={disabled}
                            fieldName="legalRequirements"
                            itemLabelKeyword={data.legalRequirement}
                            legendKeyword={data.legalRequirements}
                            onAddAction={() => addTextRow("legalRequirements")}
                            onChangeAction={(key, value) =>
                                updateTextRow("legalRequirements", key, value)
                            }
                            onRemoveAction={(key) =>
                                removeTextRow("legalRequirements", key)
                            }
                            removeLabelKeyword={data.removeLegalRequirement}
                            required
                            rows={state.legalRequirements}
                        />
                    </FieldSet>

                    {isSecondRanked && (
                        <>
                            <Separator />

                            <FieldSet>
                                <FieldLegend>
                                    {t(data.improvementConditionTitle)}
                                </FieldLegend>
                                <NkrRadioGroup
                                    disabled={disabled}
                                    label={t(data.improvementConditionRequired)}
                                    name="improvementConditionRequired"
                                    onValueChange={(value) =>
                                        setState((current) => ({
                                            ...current,
                                            improvementConditionRequired: value,
                                            improvementConditions:
                                                value === BOOLEAN_TRUE
                                                    ? current.improvementConditions
                                                    : "",
                                        }))
                                    }
                                    options={yesNoOptions}
                                    required
                                    showRequiredMark
                                    value={state.improvementConditionRequired}
                                />
                                {improvementConditionRequired && (
                                    <NkrTextarea
                                        autoComplete="off"
                                        characterLimit={StringType.Text4000}
                                        label={t(data.improvementConditions)}
                                        name="improvementConditions"
                                        onChange={(event) =>
                                            setState((current) => ({
                                                ...current,
                                                improvementConditions:
                                                    event.target.value,
                                            }))
                                        }
                                        required
                                        rows={3}
                                        showRequiredMark
                                        value={state.improvementConditions}
                                    />
                                )}
                            </FieldSet>
                        </>
                    )}

                    <Separator />

                    <div className="grid gap-6 sm:grid-cols-2">
                        <NkrSelect
                            disabled={disabled}
                            label={t(data.contractSigningSubject)}
                            name="contractSigningSubject"
                            onValueChange={(value) =>
                                setState((current) => ({
                                    ...current,
                                    contractSigningSubject:
                                        value !== null &&
                                        isValidContractSigningSubject(value)
                                            ? value
                                            : null,
                                }))
                            }
                            options={contractSigningSubjectOptions}
                            required
                            showRequiredMark
                            value={state.contractSigningSubject}
                        />
                        <div className="sm:col-span-2">
                            <NkrTextInput
                                autoComplete="off"
                                inputMode="numeric"
                                label={t(data.contractSigningTermDays)}
                                name="contractSigningTermDays"
                                onChange={(event) =>
                                    setState((current) => ({
                                        ...current,
                                        contractSigningTermDays:
                                            event.target.value,
                                    }))
                                }
                                onKeyDown={restrictNumericKeyDown}
                                required
                                showRequiredMark
                                type="text"
                                value={state.contractSigningTermDays}
                            />
                        </div>
                    </div>

                    <TextRowList
                        addLabelKeyword={data.addDispositiveItem}
                        characterLimit={StringType.Text8000}
                        disabled={disabled}
                        fieldName="additionalDispositiveItems"
                        itemLabelKeyword={data.dispositiveItem}
                        legendKeyword={data.dispositiveItems}
                        onAddAction={() => addTextRow("dispositiveItems")}
                        onChangeAction={(key, value) =>
                            updateTextRow("dispositiveItems", key, value)
                        }
                        onRemoveAction={(key) =>
                            removeTextRow("dispositiveItems", key)
                        }
                        removeLabelKeyword={data.removeDispositiveItem}
                        rows={state.dispositiveItems}
                    />

                    <NkrTextarea
                        autoComplete="off"
                        characterLimit={StringType.Text4000}
                        label={t(data.motives)}
                        name="motives"
                        onChange={(event) =>
                            setState((current) => ({
                                ...current,
                                motives: event.target.value,
                            }))
                        }
                        required
                        rows={5}
                        showRequiredMark
                        value={state.motives}
                    />

                    <div className="sm:w-1/2">
                        <NkrTextInput
                            autoComplete="off"
                            characterLimit={StringType.Text100}
                            label={t(
                                str.procedures.decision.approvalAct
                                    .signatoryName,
                            )}
                            name="signatoryName"
                            onChange={(event) =>
                                setState((current) => ({
                                    ...current,
                                    signatoryName: event.target.value,
                                }))
                            }
                            required
                            showRequiredMark
                            value={state.signatoryName}
                        />
                    </div>

                    <NkrReadOnlyFieldValue
                        label={t(data.notificationText)}
                        value={decision.notificationText}
                    />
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
                    str.procedures.decision.dataReset
                        .signatureConfirmDescription
                }
                onCancelAction={submitConfirmation.cancel}
                onConfirmAction={submitConfirmation.confirm}
                open={submitConfirmation.isConfirmationOpen}
            />
        </NkrForm>
    );
}

function formatDecisionReference(
    decisionNumber: string | null,
    decisionDate: Date | null,
): string | null {
    if (!decisionNumber || !decisionDate) {
        return null;
    }

    return `№ ${decisionNumber} / ${formatDate(decisionDate)}`;
}

function RemoveRowButton({
    labelKeyword,
    disabled,
    onRemoveAction,
}: {
    readonly labelKeyword: Keyword;
    readonly disabled: boolean;
    readonly onRemoveAction: () => void;
}) {
    const t = useTranslator();

    return (
        <NkrRowRemoveButton
            disabled={disabled}
            label={t(labelKeyword)}
            onRemove={onRemoveAction}
        />
    );
}

function TextRowList({
    addLabelKeyword,
    characterLimit,
    disabled,
    fieldName,
    itemLabelKeyword,
    legendKeyword,
    onAddAction,
    onChangeAction,
    onRemoveAction,
    removeLabelKeyword,
    required = false,
    rows,
}: {
    readonly addLabelKeyword: Keyword;
    readonly characterLimit: number;
    readonly disabled: boolean;
    readonly fieldName: string;
    readonly itemLabelKeyword: Keyword;
    readonly legendKeyword: Keyword;
    readonly onAddAction: () => void;
    readonly onChangeAction: (key: string, value: string) => void;
    readonly onRemoveAction: (key: string) => void;
    readonly removeLabelKeyword: Keyword;
    readonly required?: boolean;
    readonly rows: readonly TextRow[];
}) {
    const t = useTranslator();
    const canRemoveRows = !required || rows.length > 1;
    const submittedRowIndexes = toSubmittedRowIndexes(rows);

    return (
        <FieldSet>
            <div className="flex items-center justify-between gap-4">
                <FieldLegend>{t(legendKeyword)}</FieldLegend>
                <Button
                    color="blue"
                    disabled={disabled}
                    emphasis="secondary"
                    onClick={onAddAction}
                    size="sm"
                    type="button"
                >
                    {t(addLabelKeyword)}
                </Button>
            </div>
            <div className="grid gap-3">
                {rows.map((row, index) => (
                    <div
                        className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start"
                        key={row.key}
                    >
                        <NkrTextarea
                            autoComplete="off"
                            characterLimit={characterLimit}
                            label={t(itemLabelKeyword)}
                            name={
                                submittedRowIndexes[index] == null
                                    ? undefined
                                    : `${fieldName}.${submittedRowIndexes[index]}`
                            }
                            onChange={(event) =>
                                onChangeAction(row.key, event.target.value)
                            }
                            rows={3}
                            showRequiredMark={required}
                            value={row.value}
                        />
                        {canRemoveRows && (
                            <RemoveRowButton
                                disabled={disabled}
                                labelKeyword={removeLabelKeyword}
                                onRemoveAction={() => onRemoveAction(row.key)}
                            />
                        )}
                    </div>
                ))}
            </div>
            <FieldIssue path={fieldName} />
        </FieldSet>
    );
}

// The "at least one entry" errors carry the list path, which matches no rendered
// input, and the toast is suppressed whenever validation issues exist — so they
// must be surfaced here or the failure is silent.
function FieldIssue({ path }: { readonly path: string }) {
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
