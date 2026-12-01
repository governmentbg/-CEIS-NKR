"use client";

import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { NkrCheckbox } from "@/components/forms/nkr-checkbox";
import { NkrDatePicker } from "@/components/forms/nkr-date-picker";
import { FieldLegend, FieldSet } from "@/components/ui/field";
import {
    AppealActType,
    AppealSubject,
    CpcAppealResult,
    CpcAppealStatus,
    getCpcAppealResults,
    getSacAppealResults,
    isSacResultRequired,
    SacAppealResult,
} from "../domain/closing-report-appeal";
import { closingReportShortTextMaxLength } from "../domain/procedure-batch-closing-report";
import { ChoiceField, TextField, YesNoField } from "./closing-report-fields";
import {
    type AppealState,
    BOOLEAN_TRUE,
    emptyAppealState,
} from "./closing-report-form-state";

const appeals = str.procedures.batch.closingReport.appeals;

const subjectTitles: Record<AppealSubject, Keyword> = {
    [AppealSubject.OpeningDecision]: appeals.openingDecision,
    [AppealSubject.AwardDecision]: appeals.awardDecision,
    [AppealSubject.OtherAction]: appeals.otherAction,
    [AppealSubject.CommissionDecision]: appeals.commissionDecision,
};

const cpcStatusLabels: Record<AppealSubject, Keyword> = {
    [AppealSubject.OpeningDecision]: appeals.cpcStatusQuestions.openingDecision,
    [AppealSubject.AwardDecision]: appeals.cpcStatusQuestions.awardDecision,
    [AppealSubject.OtherAction]: appeals.cpcStatus,
    [AppealSubject.CommissionDecision]: appeals.cpcStatus,
};

const appealedWithoutProceedingsLabels: Record<AppealSubject, Keyword> = {
    [AppealSubject.OpeningDecision]:
        appeals.cpcStatuses.appealedWithoutProceedings.openingDecision,
    [AppealSubject.AwardDecision]:
        appeals.cpcStatuses.appealedWithoutProceedings.awardDecision,
    [AppealSubject.OtherAction]:
        appeals.cpcStatuses.appealedWithoutProceedings.otherAction,
    [AppealSubject.CommissionDecision]:
        appeals.cpcStatuses.appealedWithoutProceedings.commissionDecision,
};

function getCpcStatusOptions(subject: AppealSubject) {
    return [
        {
            value: CpcAppealStatus.Appealed,
            label: appeals.cpcStatuses.appealed,
        },
        {
            value: CpcAppealStatus.AppealedWithoutProceedings,
            label: appealedWithoutProceedingsLabels[subject],
        },
        {
            value: CpcAppealStatus.NotAppealed,
            label: appeals.cpcStatuses.notAppealed,
        },
    ];
}

const actTypeOptions = [
    { value: AppealActType.Decision, label: appeals.actTypes.decision },
    { value: AppealActType.Ruling, label: appeals.actTypes.ruling },
    { value: AppealActType.Order, label: appeals.actTypes.order },
];

const cpcResultLabels: Record<CpcAppealResult, Keyword> = {
    [CpcAppealResult.ComplaintRejected]: appeals.cpcResults.complaintRejected,
    [CpcAppealResult.DecisionCancelled]: appeals.cpcResults.decisionCancelled,
    [CpcAppealResult.UnlawfulWithoutCancellation]:
        appeals.cpcResults.unlawfulWithoutCancellation,
    [CpcAppealResult.DecisionVoid]: appeals.cpcResults.decisionVoid,
    [CpcAppealResult.ProceedingsTerminated]:
        appeals.cpcResults.proceedingsTerminated,
};

const sacResultLabels: Record<SacAppealResult, Keyword> = {
    [SacAppealResult.ActCancelled]: appeals.sacResults.actCancelled,
    [SacAppealResult.ActUpheld]: appeals.sacResults.actUpheld,
    [SacAppealResult.ComplaintNotExamined]:
        appeals.sacResults.complaintNotExamined,
};

const subjectCpcResultLabels: Record<
    AppealSubject,
    Partial<Record<CpcAppealResult, Keyword>>
> = {
    [AppealSubject.OpeningDecision]: {
        [CpcAppealResult.DecisionCancelled]:
            appeals.cpcResults.openingDecisionCancelled,
        [CpcAppealResult.DecisionVoid]: appeals.cpcResults.openingDecisionVoid,
    },
    [AppealSubject.AwardDecision]: {},
    [AppealSubject.OtherAction]: {
        [CpcAppealResult.DecisionCancelled]: appeals.cpcResults.actionCancelled,
    },
    [AppealSubject.CommissionDecision]: {},
};

function getCpcResultLabel(
    subject: AppealSubject,
    result: CpcAppealResult,
): Keyword {
    return subjectCpcResultLabels[subject][result] ?? cpcResultLabels[result];
}

// One appeal point of section III: the КЗК answer and, once there is a КЗК
// act, whether it went to the ВАС. Each answer reveals only the questions it
// makes relevant; the hidden ones are dropped when the form is saved.
export function ClosingReportAppealFieldset({
    disabled,
    onChange,
    subject,
    value,
}: {
    readonly disabled: boolean;
    readonly onChange: (value: AppealState) => void;
    readonly subject: AppealSubject;
    readonly value: AppealState;
}) {
    const t = useTranslator();
    const set = <TKey extends keyof AppealState>(
        key: TKey,
        fieldValue: AppealState[TKey],
    ) => onChange({ ...value, [key]: fieldValue });
    const name = (field: keyof AppealState) => `${subject}.${field}`;

    const isAppealed = value.cpcStatus === CpcAppealStatus.Appealed;
    const hasCpcAct =
        isAppealed ||
        value.cpcStatus === CpcAppealStatus.AppealedWithoutProceedings;
    const sacAppealed = value.sacAppealed === BOOLEAN_TRUE;

    return (
        <FieldSet>
            <FieldLegend>{t(subjectTitles[subject])}</FieldLegend>
            <ChoiceField
                disabled={disabled}
                label={cpcStatusLabels[subject]}
                name={name("cpcStatus")}
                onValueChange={(cpcStatus) =>
                    onChange({ ...emptyAppealState(), cpcStatus })
                }
                options={getCpcStatusOptions(subject)}
                value={value.cpcStatus}
            />

            {isAppealed && (
                <div className="grid gap-6 sm:grid-cols-2">
                    <TextField
                        characterLimit={closingReportShortTextMaxLength}
                        disabled={disabled}
                        label={appeals.cpcCaseNumber}
                        name={name("cpcCaseNumber")}
                        onValueChange={(text) => set("cpcCaseNumber", text)}
                        value={value.cpcCaseNumber}
                    />
                    <ChoiceField
                        disabled={disabled}
                        label={appeals.actType}
                        name={name("cpcActType")}
                        onValueChange={(actType) => set("cpcActType", actType)}
                        options={actTypeOptions}
                        value={value.cpcActType}
                    />
                </div>
            )}

            {hasCpcAct && (
                <div className="grid gap-6 sm:grid-cols-2">
                    <TextField
                        characterLimit={closingReportShortTextMaxLength}
                        disabled={disabled}
                        label={
                            isAppealed ? appeals.actNumber : appeals.orderNumber
                        }
                        name={name("cpcActNumber")}
                        onValueChange={(text) => set("cpcActNumber", text)}
                        value={value.cpcActNumber}
                    />
                    <NkrDatePicker
                        disabled={disabled}
                        label={isAppealed ? appeals.actDate : appeals.orderDate}
                        name={name("cpcActDate")}
                        onValueChange={(date) =>
                            set("cpcActDate", date ?? null)
                        }
                        showRequiredMark
                        value={value.cpcActDate}
                    />
                </div>
            )}

            {isAppealed && (
                <ChoiceField
                    disabled={disabled}
                    label={appeals.cpcResult}
                    name={name("cpcResult")}
                    onValueChange={(result) => set("cpcResult", result)}
                    options={getCpcAppealResults(subject).map((result) => ({
                        value: result,
                        label: getCpcResultLabel(subject, result),
                    }))}
                    value={value.cpcResult}
                />
            )}

            {hasCpcAct && (
                <YesNoField
                    disabled={disabled}
                    label={appeals.sacAppealed}
                    name={name("sacAppealed")}
                    onValueChange={(answer) =>
                        onChange({
                            ...value,
                            sacAppealed: answer,
                            sacCaseNumber: "",
                            sacActType: null,
                            sacActNumber: "",
                            sacActDate: null,
                            sacResult: null,
                        })
                    }
                    value={value.sacAppealed}
                />
            )}

            {hasCpcAct && sacAppealed && (
                <>
                    <div className="grid gap-6 sm:grid-cols-2">
                        <TextField
                            characterLimit={closingReportShortTextMaxLength}
                            disabled={disabled}
                            label={appeals.sacCaseNumber}
                            name={name("sacCaseNumber")}
                            onValueChange={(text) => set("sacCaseNumber", text)}
                            value={value.sacCaseNumber}
                        />
                        <ChoiceField
                            disabled={disabled}
                            label={appeals.actType}
                            name={name("sacActType")}
                            onValueChange={(actType) =>
                                set("sacActType", actType)
                            }
                            options={actTypeOptions}
                            value={value.sacActType}
                        />
                        <TextField
                            characterLimit={closingReportShortTextMaxLength}
                            disabled={disabled}
                            label={appeals.actNumber}
                            name={name("sacActNumber")}
                            onValueChange={(text) => set("sacActNumber", text)}
                            value={value.sacActNumber}
                        />
                        <NkrDatePicker
                            disabled={disabled}
                            label={appeals.actDate}
                            name={name("sacActDate")}
                            onValueChange={(date) =>
                                set("sacActDate", date ?? null)
                            }
                            showRequiredMark
                            value={value.sacActDate}
                        />
                    </div>
                    <SacResultField
                        disabled={disabled}
                        name={name("sacResult")}
                        onValueChange={(result) => set("sacResult", result)}
                        subject={subject}
                        value={value.sacResult}
                    />
                </>
            )}
        </FieldSet>
    );
}

// The appeal against another decision, action or inaction asks for one of
// three ВАС results; the other points offer only "оставена без разглеждане",
// marked when it applies.
function SacResultField({
    disabled,
    name,
    onValueChange,
    subject,
    value,
}: {
    readonly disabled: boolean;
    readonly name: string;
    readonly onValueChange: (value: string | null) => void;
    readonly subject: AppealSubject;
    readonly value: string | null;
}) {
    const t = useTranslator();

    if (isSacResultRequired(subject)) {
        return (
            <ChoiceField
                disabled={disabled}
                label={appeals.sacResult}
                name={name}
                onValueChange={onValueChange}
                options={getSacAppealResults(subject).map((result) => ({
                    value: result,
                    label: sacResultLabels[result],
                }))}
                value={value}
            />
        );
    }

    return (
        <NkrCheckbox
            checked={value === SacAppealResult.ComplaintNotExamined}
            disabled={disabled}
            label={t(appeals.sacResults.complaintNotExamined)}
            name={name}
            onCheckedChange={(checked) =>
                onValueChange(
                    checked ? SacAppealResult.ComplaintNotExamined : null,
                )
            }
        />
    );
}
