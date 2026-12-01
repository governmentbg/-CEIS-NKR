"use client";

import { useCallback, useMemo, useState } from "react";

import { formatDate } from "@/building-blocks/application/format";
import {
    toFieldNameIssuePaths,
    useFormAction,
} from "@/building-blocks/application/forms";
import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { StringType } from "@/building-blocks/domain/string-type";
import { NkrReadOnlyFieldValue } from "@/components/common/nkr-field-value";
import { NkrDatePicker } from "@/components/forms/nkr-date-picker";
import { NkrForm } from "@/components/forms/nkr-form";
import { NkrTextInput } from "@/components/forms/nkr-input";
import { NkrRadioGroup } from "@/components/forms/nkr-radio-group";
import { NkrTextarea } from "@/components/forms/nkr-textarea";
import { Button } from "@/components/ui/button";
import { FieldLegend, FieldSet } from "@/components/ui/field";
import { Separator } from "@/components/ui/separator";
import type { ConcessionTerminationInfoRecordView } from "../application/get-concession-termination-info-view/get-concession-termination-info-view";
import { updateConcessionTerminationInfoDataAction } from "../application/update-concession-termination-info-data/update-concession-termination-info-data.action";
import type { UpdateConcessionTerminationInfoDataFormInput } from "../application/update-concession-termination-info-data/update-concession-termination-info-data.validation";
import {
    buildZpbObjectSentence,
    type ConcessionTerminationInfoConcessionSummary,
} from "../documents/concession-termination-info-document-content";
import {
    ConcessionTerminationBreachingParty,
    isValidConcessionTerminationBreachingParty,
} from "../domain/concession-termination-breaching-party";
import {
    ConcessionTerminationLegalBasis,
    isLegalBasisAllowedForLaw,
    legalBasesByLaw,
} from "../domain/concession-termination-legal-basis";
import {
    breachingPartyKeyword,
    legalBasisKeywordByLaw,
} from "./concession-termination-info-keywords";

const keywords = str.concessions.terminationInfo;
const fields = keywords.fields;
const sections = keywords.sections;

type TextField =
    | "depositName"
    | "depositSections"
    | "resourceType"
    | "otherContractualBasis"
    | "additionalInformation"
    | "signatoryName"
    | "actName"
    | "actNumber"
    | "stateEnterpriseOtherCondition"
    | "otherBasis"
    | "handoverProtocolNumber"
    | "otherLegalBasis";

type DateField =
    | "terminationDate"
    | "actDate"
    | "objectAcceptanceDate"
    | "handoverProtocolDate";

type FormState = Record<TextField, string> &
    Record<DateField, Date | null> & {
        readonly legalBasis: ConcessionTerminationLegalBasis | null;
        readonly breachingParty: ConcessionTerminationBreachingParty | null;
    };

function initialState(record: ConcessionTerminationInfoRecordView): FormState {
    return {
        depositName: record.depositName ?? "",
        depositSections: record.depositSections ?? "",
        resourceType: record.resourceType ?? "",
        otherContractualBasis: record.otherContractualBasis ?? "",
        additionalInformation: record.additionalInformation ?? "",
        signatoryName: record.signatoryName ?? "",
        actName: record.actName ?? "",
        actNumber: record.actNumber ?? "",
        stateEnterpriseOtherCondition:
            record.stateEnterpriseOtherCondition ?? "",
        otherBasis: record.otherBasis ?? "",
        handoverProtocolNumber: record.handoverProtocolNumber ?? "",
        otherLegalBasis: record.otherLegalBasis ?? "",
        terminationDate: record.terminationDate,
        actDate: record.actDate,
        objectAcceptanceDate: record.objectAcceptanceDate,
        handoverProtocolDate: record.handoverProtocolDate,
        legalBasis: record.legalBasis,
        breachingParty: record.breachingParty,
    };
}

function emptyToNull(value: string): string | null {
    const text = value.trim();
    return text === "" ? null : text;
}

function buildFormInput(
    record: ConcessionTerminationInfoRecordView,
    state: FormState,
): UpdateConcessionTerminationInfoDataFormInput {
    const common = {
        terminationInfoId: record.id,
        terminationDate: state.terminationDate,
        legalBasis: state.legalBasis,
        otherContractualBasis: emptyToNull(state.otherContractualBasis),
        additionalInformation: emptyToNull(state.additionalInformation),
        signatoryName: emptyToNull(state.signatoryName),
    };

    if (record.law === ConcessionLaw.Zuchk) {
        return {
            ...common,
            breachingParty: state.breachingParty,
            otherLegalBasis: emptyToNull(state.otherLegalBasis),
        };
    }

    return {
        ...common,
        depositName: emptyToNull(state.depositName),
        depositSections: emptyToNull(state.depositSections),
        resourceType: emptyToNull(state.resourceType),
        actName: emptyToNull(state.actName),
        actNumber: emptyToNull(state.actNumber),
        actDate: state.actDate,
        stateEnterpriseOtherCondition: emptyToNull(
            state.stateEnterpriseOtherCondition,
        ),
        otherBasis: emptyToNull(state.otherBasis),
        objectAcceptanceDate: state.objectAcceptanceDate,
        handoverProtocolNumber: emptyToNull(state.handoverProtocolNumber),
        handoverProtocolDate: state.handoverProtocolDate,
    };
}

function conditionalFieldFor(
    legalBasis: ConcessionTerminationLegalBasis | null,
): { readonly name: TextField; readonly label: Keyword } | null {
    switch (legalBasis) {
        case ConcessionTerminationLegalBasis.OtherContractualGround:
            return {
                name: "otherContractualBasis",
                label: fields.otherContractualBasis,
            };
        case ConcessionTerminationLegalBasis.StateEnterpriseOtherCondition:
            return {
                name: "stateEnterpriseOtherCondition",
                label: fields.stateEnterpriseOtherCondition,
            };
        case ConcessionTerminationLegalBasis.Other:
            return { name: "otherBasis", label: fields.otherBasis };
        case ConcessionTerminationLegalBasis.OtherLegalGround:
            return { name: "otherLegalBasis", label: fields.otherLegalBasis };
        default:
            return null;
    }
}

export function ConcessionTerminationInfoDataForm({
    terminationInfo,
    concessionSummary,
    signatureTitle,
    disabled,
}: {
    readonly terminationInfo: ConcessionTerminationInfoRecordView;
    readonly concessionSummary: ConcessionTerminationInfoConcessionSummary;
    readonly signatureTitle: string | null;
    readonly disabled: boolean;
}) {
    const t = useTranslator();
    const [state, setState] = useState<FormState>(() =>
        initialState(terminationInfo),
    );
    const isZpb = terminationInfo.law === ConcessionLaw.Zpb;

    const buildInput = useCallback(
        () => buildFormInput(terminationInfo, state),
        [terminationInfo, state],
    );

    const { isPending, formProps } =
        useFormAction<UpdateConcessionTerminationInfoDataFormInput>({
            action: async (input) =>
                toFieldNameIssuePaths(
                    await updateConcessionTerminationInfoDataAction(input),
                ),
            successMessage: keywords.saved,
            toInputAction: buildInput,
        });

    const legalBasisOptions = useMemo(
        () =>
            legalBasesByLaw[terminationInfo.law].map((legalBasis) => ({
                value: legalBasis,
                label: t(
                    legalBasisKeywordByLaw[terminationInfo.law][
                        legalBasis
                    ] as Keyword,
                ),
            })),
        [t, terminationInfo.law],
    );

    const breachingPartyOptions = useMemo(
        () =>
            Object.values(ConcessionTerminationBreachingParty).map(
                (breachingParty) => ({
                    value: breachingParty,
                    label: t(breachingPartyKeyword[breachingParty]),
                }),
            ),
        [t],
    );

    const setText = (name: TextField, value: string) =>
        setState((current) => ({ ...current, [name]: value }));
    const setDate = (name: DateField, value: Date | undefined) =>
        setState((current) => ({ ...current, [name]: value ?? null }));

    const conditionalField = conditionalFieldFor(state.legalBasis);

    return (
        <NkrForm className="grid gap-6" {...formProps}>
            <ConcessionSections
                concessionSummary={concessionSummary}
                isZpb={isZpb}
                objectSentence={buildZpbObjectSentence({
                    depositName: emptyToNull(state.depositName),
                    depositSections: emptyToNull(state.depositSections),
                    resourceType: emptyToNull(state.resourceType),
                    municipalities: concessionSummary.municipalities,
                    districts: concessionSummary.districts,
                })}
            />

            <FieldSet disabled={disabled}>
                <div className="grid gap-6">
                    {isZpb && (
                        <>
                            <Separator />
                            <FieldSet>
                                <FieldLegend>{t(sections.object)}</FieldLegend>
                                <p className="text-sm text-muted-foreground">
                                    {t(fields.depositHint)}
                                </p>
                                <NkrTextarea
                                    autoComplete="off"
                                    characterLimit={StringType.Text4000}
                                    label={t(fields.depositName)}
                                    name="depositName"
                                    onChange={(event) =>
                                        setText(
                                            "depositName",
                                            event.target.value,
                                        )
                                    }
                                    required
                                    rows={3}
                                    showRequiredMark
                                    value={state.depositName}
                                />
                                <NkrTextInput
                                    autoComplete="off"
                                    characterLimit={StringType.Text4000}
                                    description={t(fields.depositSectionsHint)}
                                    label={t(fields.depositSections)}
                                    name="depositSections"
                                    onChange={(event) =>
                                        setText(
                                            "depositSections",
                                            event.target.value,
                                        )
                                    }
                                    value={state.depositSections}
                                />
                                <NkrTextInput
                                    autoComplete="off"
                                    characterLimit={StringType.Text500}
                                    label={t(fields.resourceType)}
                                    name="resourceType"
                                    onChange={(event) =>
                                        setText(
                                            "resourceType",
                                            event.target.value,
                                        )
                                    }
                                    required
                                    showRequiredMark
                                    value={state.resourceType}
                                />
                            </FieldSet>
                        </>
                    )}

                    <Separator />

                    <FieldSet>
                        <FieldLegend>
                            {t(
                                isZpb
                                    ? sections.terminationZpb
                                    : sections.terminationZuchk,
                            )}
                        </FieldLegend>
                        <div className="sm:w-1/2">
                            <NkrDatePicker
                                disabled={disabled}
                                label={fields.terminationDate}
                                name="terminationDate"
                                onValueChange={(value) =>
                                    setDate("terminationDate", value)
                                }
                                required
                                showRequiredMark
                                value={state.terminationDate}
                            />
                        </div>
                        {isZpb && (
                            <>
                                <NkrTextInput
                                    autoComplete="off"
                                    characterLimit={StringType.Text500}
                                    label={t(fields.actName)}
                                    name="actName"
                                    onChange={(event) =>
                                        setText("actName", event.target.value)
                                    }
                                    required
                                    showRequiredMark
                                    value={state.actName}
                                />
                                <div className="grid gap-6 sm:grid-cols-2">
                                    <NkrTextInput
                                        autoComplete="off"
                                        characterLimit={StringType.Text100}
                                        label={t(fields.actNumber)}
                                        name="actNumber"
                                        onChange={(event) =>
                                            setText(
                                                "actNumber",
                                                event.target.value,
                                            )
                                        }
                                        required
                                        showRequiredMark
                                        value={state.actNumber}
                                    />
                                    <NkrDatePicker
                                        disabled={disabled}
                                        label={fields.actDate}
                                        name="actDate"
                                        onValueChange={(value) =>
                                            setDate("actDate", value)
                                        }
                                        required
                                        showRequiredMark
                                        value={state.actDate}
                                    />
                                </div>
                            </>
                        )}
                    </FieldSet>

                    <Separator />

                    <FieldSet>
                        <NkrRadioGroup
                            disabled={disabled}
                            label={t(sections.legalBasis)}
                            name="legalBasis"
                            onValueChange={(value) =>
                                setState((current) => ({
                                    ...current,
                                    legalBasis: isLegalBasisAllowedForLaw(
                                        terminationInfo.law,
                                        value,
                                    )
                                        ? value
                                        : null,
                                }))
                            }
                            options={legalBasisOptions}
                            required
                            showRequiredMark
                            value={state.legalBasis}
                        />
                        {conditionalField && (
                            <NkrTextarea
                                autoComplete="off"
                                characterLimit={StringType.Text4000}
                                label={t(conditionalField.label)}
                                name={conditionalField.name}
                                onChange={(event) =>
                                    setText(
                                        conditionalField.name,
                                        event.target.value,
                                    )
                                }
                                required
                                rows={3}
                                showRequiredMark
                                value={state[conditionalField.name]}
                            />
                        )}
                        {state.legalBasis ===
                            ConcessionTerminationLegalBasis.ContractBreach && (
                            <NkrRadioGroup
                                disabled={disabled}
                                label={t(fields.breachingParty)}
                                name="breachingParty"
                                onValueChange={(value) =>
                                    setState((current) => ({
                                        ...current,
                                        breachingParty:
                                            isValidConcessionTerminationBreachingParty(
                                                value,
                                            )
                                                ? value
                                                : null,
                                    }))
                                }
                                options={breachingPartyOptions}
                                required
                                showRequiredMark
                                value={state.breachingParty}
                            />
                        )}
                    </FieldSet>

                    {isZpb && (
                        <>
                            <Separator />
                            <FieldSet>
                                <FieldLegend>
                                    {t(sections.handover)}
                                </FieldLegend>
                                <div className="sm:w-1/2">
                                    <NkrDatePicker
                                        disabled={disabled}
                                        label={fields.objectAcceptanceDate}
                                        name="objectAcceptanceDate"
                                        onValueChange={(value) =>
                                            setDate(
                                                "objectAcceptanceDate",
                                                value,
                                            )
                                        }
                                        required
                                        showRequiredMark
                                        value={state.objectAcceptanceDate}
                                    />
                                </div>
                                <div className="grid gap-6 sm:grid-cols-2">
                                    <NkrTextInput
                                        autoComplete="off"
                                        characterLimit={StringType.Text100}
                                        label={t(fields.handoverProtocolNumber)}
                                        name="handoverProtocolNumber"
                                        onChange={(event) =>
                                            setText(
                                                "handoverProtocolNumber",
                                                event.target.value,
                                            )
                                        }
                                        required
                                        showRequiredMark
                                        value={state.handoverProtocolNumber}
                                    />
                                    <NkrDatePicker
                                        disabled={disabled}
                                        label={fields.handoverProtocolDate}
                                        name="handoverProtocolDate"
                                        onValueChange={(value) =>
                                            setDate(
                                                "handoverProtocolDate",
                                                value,
                                            )
                                        }
                                        required
                                        showRequiredMark
                                        value={state.handoverProtocolDate}
                                    />
                                </div>
                            </FieldSet>
                        </>
                    )}

                    <Separator />

                    <NkrTextarea
                        autoComplete="off"
                        characterLimit={StringType.Text4000}
                        label={t(fields.additionalInformation)}
                        name="additionalInformation"
                        onChange={(event) =>
                            setText("additionalInformation", event.target.value)
                        }
                        rows={4}
                        value={state.additionalInformation}
                    />

                    <FieldSet>
                        <FieldLegend>{t(sections.signatory)}</FieldLegend>
                        <div className="grid gap-6 sm:grid-cols-2">
                            <NkrReadOnlyFieldValue
                                label={t(fields.signatureTitle)}
                                value={signatureTitle}
                            />
                            <NkrTextInput
                                autoComplete="off"
                                characterLimit={StringType.Text250}
                                label={t(fields.signatoryName)}
                                name="signatoryName"
                                onChange={(event) =>
                                    setText("signatoryName", event.target.value)
                                }
                                required
                                showRequiredMark
                                value={state.signatoryName}
                            />
                        </div>
                    </FieldSet>
                </div>
            </FieldSet>

            {!disabled && (
                <div className="flex justify-end">
                    <Button color="blue" disabled={isPending} type="submit">
                        {t(isPending ? keywords.saving : keywords.save)}
                    </Button>
                </div>
            )}
        </NkrForm>
    );
}

function ConcessionSections({
    concessionSummary,
    isZpb,
    objectSentence,
}: {
    readonly concessionSummary: ConcessionTerminationInfoConcessionSummary;
    readonly isZpb: boolean;
    readonly objectSentence: string;
}) {
    const t = useTranslator();
    const registration =
        concessionSummary.registrationLines.length === 0
            ? null
            : concessionSummary.registrationLines.join("; ");

    return (
        <div className="grid gap-6">
            <FieldSet>
                <FieldLegend>
                    {t(
                        isZpb
                            ? sections.concessionZpb
                            : sections.concessionZuchk,
                    )}
                </FieldLegend>
                <NkrReadOnlyFieldValue
                    label={t(fields.concessionName)}
                    value={concessionSummary.concessionName}
                />
                {isZpb && (
                    <NkrReadOnlyFieldValue
                        label={t(sections.object)}
                        value={objectSentence}
                    />
                )}
            </FieldSet>
            <FieldSet>
                <FieldLegend>{t(sections.contract)}</FieldLegend>
                <div className="grid gap-6 sm:grid-cols-2">
                    <NkrReadOnlyFieldValue
                        label={t(fields.contractSignedOn)}
                        value={formatDate(concessionSummary.contractSignedOn)}
                    />
                    <NkrReadOnlyFieldValue
                        label={t(fields.contractStartsOn)}
                        value={formatDate(concessionSummary.contractStartsOn)}
                    />
                    <NkrReadOnlyFieldValue
                        label={t(fields.concessionaireName)}
                        value={concessionSummary.concessionaireName}
                    />
                    <NkrReadOnlyFieldValue
                        label={t(fields.concessionaireRegistration)}
                        value={registration}
                    />
                </div>
            </FieldSet>
        </div>
    );
}
