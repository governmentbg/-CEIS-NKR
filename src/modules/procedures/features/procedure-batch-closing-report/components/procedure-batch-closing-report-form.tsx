"use client";

import { IconDownload } from "@tabler/icons-react";
import { useMemo, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import {
    formValidationService,
    toFieldNameIssuePaths,
    useAutosaveDraft,
    useFlushBeforeNavigate,
    useRevealFirstInvalidField,
} from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import type { ResultError } from "@/building-blocks/domain/result";
import { NkrMessage } from "@/components/common/nkr-message";
import { NkrConfirmationDialog } from "@/components/dialogs/nkr-confirmation-dialog";
import { NkrDatePicker } from "@/components/forms/nkr-date-picker";
import { NkrForm } from "@/components/forms/nkr-form";
import { NkrRowRemoveButton } from "@/components/forms/nkr-row-remove-button";
import { NkrTextarea } from "@/components/forms/nkr-textarea";
import { downloadPdfPreview } from "@/components/pdf/download-pdf-preview";
import { Button } from "@/components/ui/button";
import { FieldLegend, FieldSet } from "@/components/ui/field";
import { closeProcedureBatchWithReportAction } from "../application/close-procedure-batch-with-report/close-procedure-batch-with-report.action";
import { exportProcedureBatchClosingReportPdfAction } from "../application/export-procedure-batch-closing-report-pdf/export-procedure-batch-closing-report-pdf.action";
import { saveProcedureBatchClosingReportAction } from "../application/save-procedure-batch-closing-report/save-procedure-batch-closing-report.action";
import { AppealSubject } from "../domain/closing-report-appeal";
import {
    type ClosingReportContext,
    ClosingReportParticipationForm,
    ClosingReportPreliminaryExecution,
    ClosingReportProcedureType,
    ProcedureOutcome,
    resolveReportProcedureType,
} from "../domain/closing-report-options";
import {
    closingReportAdditionalInformationMaxLength,
    closingReportLongTextMaxLength,
    closingReportShortTextMaxLength,
    type ProcedureBatchClosingReportAnswers,
} from "../domain/procedure-batch-closing-report";
import { ClosingReportAppealFieldset } from "./closing-report-appeal-fieldset";
import {
    ChoiceField,
    CountryField,
    FieldIssue,
    TextField,
    TextRowsField,
    WholeNumberField,
    YesNoField,
} from "./closing-report-fields";
import {
    type AppealState,
    BOOLEAN_TRUE,
    buildClosingReportInput,
    type ClosingReportFormState,
    countFieldsByProcedureType,
    createInitialFormState,
    createRowKey,
    deadlineFieldsByProcedureType,
    getAppealSubjects,
    type RankedParticipantRow,
} from "./closing-report-form-state";

const report = str.procedures.batch.closingReport;
const fields = report.fields;

const participationFormOptions = [
    {
        value: ClosingReportParticipationForm.Independent,
        label: fields.participationForms.independent,
    },
    {
        value: ClosingReportParticipationForm.Association,
        label: fields.participationForms.association,
    },
];

const preliminaryExecutionOptions = [
    {
        value: ClosingReportPreliminaryExecution.Allowed,
        label: fields.preliminaryExecutionOptions.allowed,
    },
    {
        value: ClosingReportPreliminaryExecution.NotAllowed,
        label: fields.preliminaryExecutionOptions.notAllowed,
    },
    {
        value: ClosingReportPreliminaryExecution.NotRequested,
        label: fields.preliminaryExecutionOptions.notRequested,
    },
];

type SetField = <TKey extends keyof ClosingReportFormState>(
    key: TKey,
    value: ClosingReportFormState[TKey],
) => void;

// The report's hand-entered answers, autosaved as they change. The PDF download
// and closing both flush the pending save first, so what is downloaded or
// submitted is what is on screen; closing then reports any missing answer back
// onto its field.
export function ProcedureBatchClosingReportForm({
    answers,
    context,
    isClosed,
    isEditable,
    procedureId,
}: {
    readonly answers: ProcedureBatchClosingReportAnswers;
    readonly context: ClosingReportContext;
    readonly isClosed: boolean;
    readonly isEditable: boolean;
    readonly procedureId: string;
}) {
    const t = useTranslator();
    const formRef = useRef<HTMLFormElement>(null);
    const [state, setState] = useState(() => createInitialFormState(answers));
    const latestStateRef = useRef(state);
    const [closeError, setCloseError] = useState<ResultError | null>(null);
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [isPending, startTransition] = useTransition();
    const autosave = useAutosaveDraft({
        action: saveProcedureBatchClosingReportAction,
        successMessage: report.saved,
    });
    const { flush, scheduleSave } = autosave;
    const error = closeError ?? autosave.error;
    useRevealFirstInvalidField(formRef, closeError, () => true);
    useFlushBeforeNavigate({ flush, enabled: isEditable });

    const disabled = !isEditable || isPending;
    const procedureType = resolveReportProcedureType(context);
    const isCompleted = context.outcome === ProcedureOutcome.Completed;
    const hasAppeals = state.hasAppeals === BOOLEAN_TRUE;
    const appealSubjects = useMemo(() => getAppealSubjects(context), [context]);

    function update(
        change: (current: ClosingReportFormState) => ClosingReportFormState,
    ) {
        const next = change(latestStateRef.current);
        latestStateRef.current = next;
        setState(next);
        setCloseError(null);
        scheduleSave(buildClosingReportInput(procedureId, next, context));
    }

    const set: SetField = (key, value) =>
        update((current) => ({ ...current, [key]: value }));
    const setAppeal = (subject: AppealSubject, value: AppealState) =>
        update((current) => ({
            ...current,
            appeals: { ...current.appeals, [subject]: value },
        }));

    function exportPdf() {
        startTransition(async () => {
            if (isEditable && !(await flush())) {
                return;
            }

            const result = await exportProcedureBatchClosingReportPdfAction({
                procedureId,
            });
            if (!result.isSuccess) {
                toast.error(t(report.exportFailed));
                return;
            }

            downloadPdfPreview(
                result.value.fileName,
                result.value.contentBase64,
            );
        });
    }

    function close() {
        startTransition(async () => {
            if (!(await flush())) {
                setConfirmOpen(false);
                return;
            }

            const result = toFieldNameIssuePaths(
                await closeProcedureBatchWithReportAction({ procedureId }),
            );
            setConfirmOpen(false);

            if (!result.isSuccess) {
                setCloseError(result.error);
                formValidationService.showToastError(result.error, t, false);
                return;
            }

            toast.success(t(str.procedures.batch.closed));
        });
    }

    return (
        <NkrForm
            className="grid gap-8"
            error={error}
            noValidate
            onSubmit={(event) => event.preventDefault()}
            ref={formRef}
        >
            {isEditable && (
                <NkrMessage
                    description={report.intro}
                    title={report.title}
                    variant="info"
                />
            )}

            <FormSection title={t(report.sections.procedure)}>
                <FieldSet>
                    <FieldLegend>{t(report.sections.deadlines)}</FieldLegend>
                    {procedureType ===
                    ClosingReportProcedureType.SocialSpecific ? (
                        <NkrTextarea
                            autoComplete="off"
                            characterLimit={closingReportLongTextMaxLength}
                            disabled={disabled}
                            label={t(fields.otherProcedureDeadlines)}
                            name="otherProcedureDeadlines"
                            onChange={(event) =>
                                set(
                                    "otherProcedureDeadlines",
                                    event.target.value,
                                )
                            }
                            rows={3}
                            showRequiredMark
                            value={state.otherProcedureDeadlines}
                        />
                    ) : (
                        <div className="grid gap-6 sm:grid-cols-2">
                            {deadlineFieldsByProcedureType[procedureType].map(
                                (field) => (
                                    <NkrDatePicker
                                        disabled={disabled}
                                        key={field.key}
                                        label={field.label}
                                        name={field.key}
                                        onValueChange={(date) =>
                                            set(field.key, date ?? null)
                                        }
                                        showRequiredMark
                                        value={state[field.key]}
                                    />
                                ),
                            )}
                        </div>
                    )}
                </FieldSet>

                <FieldSet>
                    <FieldLegend>
                        {t(report.sections.awardCriteria)}
                    </FieldLegend>
                    <YesNoField
                        disabled={disabled}
                        label={fields.concessionPaymentCriterion}
                        name="concessionPaymentCriterion"
                        onValueChange={(value) =>
                            set("concessionPaymentCriterion", value)
                        }
                        value={state.concessionPaymentCriterion}
                    />
                    <YesNoField
                        disabled={disabled}
                        label={fields.concessionDurationCriterion}
                        name="concessionDurationCriterion"
                        onValueChange={(value) =>
                            set("concessionDurationCriterion", value)
                        }
                        value={state.concessionDurationCriterion}
                    />
                    <TextRowsField
                        addLabel={fields.addAwardCriterion}
                        characterLimit={closingReportLongTextMaxLength}
                        disabled={disabled}
                        fieldName="otherAwardCriteria"
                        itemLabel={fields.otherAwardCriterion}
                        legend={fields.otherAwardCriteria}
                        onRowsChange={(rows) => set("otherAwardCriteria", rows)}
                        removeLabel={fields.removeAwardCriterion}
                        rows={state.otherAwardCriteria}
                    />
                </FieldSet>

                <FieldSet>
                    <FieldLegend>{t(report.sections.participants)}</FieldLegend>
                    <div className="grid gap-6 sm:grid-cols-2 sm:*:row-span-3 sm:*:grid sm:*:grid-rows-subgrid sm:**:data-[slot=field-label]:self-end">
                        {countFieldsByProcedureType[procedureType].map(
                            (field) => (
                                <WholeNumberField
                                    disabled={disabled}
                                    key={field.key}
                                    label={field.label}
                                    name={field.key}
                                    onValueChange={(value) =>
                                        set(field.key, value)
                                    }
                                    value={state[field.key]}
                                />
                            ),
                        )}
                    </div>
                </FieldSet>

                {isCompleted && (
                    <RankedParticipantsField
                        disabled={disabled}
                        onRowsChange={(rows) => set("rankedParticipants", rows)}
                        rows={state.rankedParticipants}
                    />
                )}
            </FormSection>

            <FormSection title={t(report.sections.appeals)}>
                <YesNoField
                    disabled={disabled}
                    label={fields.hasAppeals}
                    name="hasAppeals"
                    onValueChange={(value) => set("hasAppeals", value)}
                    value={state.hasAppeals}
                />
                {hasAppeals && (
                    <div className="grid gap-6">
                        {appealSubjects.map((subject) => (
                            <div className="grid gap-6" key={subject}>
                                <ClosingReportAppealFieldset
                                    disabled={disabled}
                                    onChange={(value) =>
                                        setAppeal(subject, value)
                                    }
                                    subject={subject}
                                    value={state.appeals[subject]}
                                />
                                {subject === AppealSubject.AwardDecision && (
                                    <ChoiceField
                                        disabled={disabled}
                                        label={
                                            fields.awardDecisionPreliminaryExecution
                                        }
                                        name="awardDecisionPreliminaryExecution"
                                        onValueChange={(value) =>
                                            set(
                                                "awardDecisionPreliminaryExecution",
                                                value,
                                            )
                                        }
                                        options={preliminaryExecutionOptions}
                                        value={
                                            state.awardDecisionPreliminaryExecution
                                        }
                                    />
                                )}
                            </div>
                        ))}
                        <YesNoField
                            disabled={disabled}
                            label={fields.wasSuspended}
                            name="wasSuspended"
                            onValueChange={(value) => {
                                set("wasSuspended", value);
                                if (
                                    value === BOOLEAN_TRUE &&
                                    state.suspensionGrounds.length === 0
                                ) {
                                    set("suspensionGrounds", [
                                        { key: createRowKey(), value: "" },
                                    ]);
                                }
                            }}
                            value={state.wasSuspended}
                        />
                        {state.wasSuspended === BOOLEAN_TRUE && (
                            <TextRowsField
                                addLabel={fields.addSuspension}
                                characterLimit={closingReportLongTextMaxLength}
                                description={fields.suspensionGroundsHint}
                                disabled={disabled}
                                fieldName="suspensionGrounds"
                                itemLabel={fields.suspensionGround}
                                legend={fields.suspensionGrounds}
                                onRowsChange={(rows) =>
                                    set("suspensionGrounds", rows)
                                }
                                removeLabel={fields.removeSuspension}
                                rows={state.suspensionGrounds}
                            />
                        )}
                        {!isCompleted && (
                            <ChoiceField
                                disabled={disabled}
                                label={
                                    fields.terminationDecisionPreliminaryExecution
                                }
                                name="terminationDecisionPreliminaryExecution"
                                onValueChange={(value) =>
                                    set(
                                        "terminationDecisionPreliminaryExecution",
                                        value,
                                    )
                                }
                                options={preliminaryExecutionOptions}
                                value={
                                    state.terminationDecisionPreliminaryExecution
                                }
                            />
                        )}
                    </div>
                )}
            </FormSection>

            {isCompleted && (
                <ResultsSection
                    context={context}
                    disabled={disabled}
                    set={set}
                    state={state}
                />
            )}

            <FormSection title={t(report.sections.additionalInformation)}>
                <NkrTextarea
                    autoComplete="off"
                    characterLimit={closingReportAdditionalInformationMaxLength}
                    disabled={disabled}
                    label={t(fields.additionalInformation)}
                    name="additionalInformation"
                    onChange={(event) =>
                        set("additionalInformation", event.target.value)
                    }
                    rows={4}
                    value={state.additionalInformation}
                />
            </FormSection>

            <div className="flex flex-wrap justify-end gap-3">
                {!isClosed && (
                    <Button
                        color="blue"
                        disabled={isPending}
                        emphasis="secondary"
                        onClick={exportPdf}
                        type="button"
                    >
                        <IconDownload />
                        {t(report.exportPdf)}
                    </Button>
                )}
                {isEditable && (
                    <Button
                        color="blue"
                        disabled={disabled}
                        onClick={() => setConfirmOpen(true)}
                        type="button"
                    >
                        {t(str.procedures.batch.closeButton)}
                    </Button>
                )}
            </div>

            <NkrConfirmationDialog
                cancel={{ disabled: isPending }}
                confirm={{
                    labelKeyword: str.procedures.batch.closeButton,
                    disabled: isPending,
                    onClick: close,
                }}
                description={str.procedures.batch.closeConfirmDescription}
                keywords={[]}
                onOpenChangeAction={setConfirmOpen}
                open={confirmOpen}
                title={str.procedures.batch.closeConfirmTitle}
            />
        </NkrForm>
    );
}

function RankedParticipantsField({
    disabled,
    onRowsChange,
    rows,
}: {
    readonly disabled: boolean;
    readonly onRowsChange: (rows: readonly RankedParticipantRow[]) => void;
    readonly rows: readonly RankedParticipantRow[];
}) {
    const t = useTranslator();
    const update = (
        key: string,
        change: Partial<Omit<RankedParticipantRow, "key">>,
    ) =>
        onRowsChange(
            rows.map((row) => (row.key === key ? { ...row, ...change } : row)),
        );

    return (
        <FieldSet>
            <div className="flex items-center justify-between gap-4">
                <FieldLegend>
                    {t(report.sections.rankedParticipants)}
                </FieldLegend>
                <Button
                    color="blue"
                    disabled={disabled}
                    emphasis="secondary"
                    onClick={() =>
                        onRowsChange([
                            ...rows,
                            {
                                key: createRowKey(),
                                name: "",
                                registrationData: "",
                                nationality: null,
                                participationForm: null,
                            },
                        ])
                    }
                    size="sm"
                    type="button"
                >
                    {t(fields.addRankedParticipant)}
                </Button>
            </div>
            <p className="text-sm text-muted-foreground">
                {t(fields.rankedParticipantsHint)}
            </p>
            {rows.map((row, index) => (
                <FieldSet key={row.key}>
                    <div className="flex items-center justify-between gap-4">
                        <FieldLegend variant="label">
                            {t(fields.rankedParticipant, { rank: index + 1 })}
                        </FieldLegend>
                        <NkrRowRemoveButton
                            disabled={disabled}
                            label={t(fields.removeRankedParticipant)}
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
                    <div className="grid gap-6 sm:grid-cols-2">
                        <TextField
                            characterLimit={closingReportShortTextMaxLength}
                            disabled={disabled}
                            label={fields.participantName}
                            name={`rankedParticipants.${index}.name`}
                            onValueChange={(name) => update(row.key, { name })}
                            value={row.name}
                        />
                        <TextField
                            characterLimit={closingReportShortTextMaxLength}
                            disabled={disabled}
                            label={fields.participantRegistrationData}
                            name={`rankedParticipants.${index}.registrationData`}
                            onValueChange={(registrationData) =>
                                update(row.key, { registrationData })
                            }
                            value={row.registrationData}
                        />
                        <CountryField
                            disabled={disabled}
                            label={fields.participantNationality}
                            name={`rankedParticipants.${index}.nationality`}
                            onValueChange={(nationality) =>
                                update(row.key, { nationality })
                            }
                            value={row.nationality}
                        />
                        <ChoiceField
                            disabled={disabled}
                            label={fields.participationForm}
                            name={`rankedParticipants.${index}.participationForm`}
                            onValueChange={(participationForm) =>
                                update(row.key, { participationForm })
                            }
                            options={participationFormOptions}
                            value={row.participationForm}
                        />
                    </div>
                </FieldSet>
            ))}
            <FieldIssue path="rankedParticipants" />
        </FieldSet>
    );
}

function ResultsSection({
    context,
    disabled,
    set,
    state,
}: {
    readonly context: ClosingReportContext;
    readonly disabled: boolean;
    readonly set: SetField;
    readonly state: ClosingReportFormState;
}) {
    const t = useTranslator();

    return (
        <FormSection title={t(report.sections.results)}>
            <FieldSet>
                <FieldLegend>
                    {t(report.sections.resultsConcessionaire)}
                </FieldLegend>
                {context.requiresConcessionaireDetails && (
                    <>
                        <p className="text-sm text-muted-foreground">
                            {t(fields.concessionaireDetailsHint)}
                        </p>
                        <div className="grid gap-6 sm:grid-cols-2">
                            <TextField
                                characterLimit={closingReportShortTextMaxLength}
                                disabled={disabled}
                                label={fields.concessionaireName}
                                name="concessionaireName"
                                onValueChange={(value) =>
                                    set("concessionaireName", value)
                                }
                                value={state.concessionaireName}
                            />
                            <TextField
                                characterLimit={closingReportShortTextMaxLength}
                                disabled={disabled}
                                label={fields.concessionaireEik}
                                name="concessionaireEik"
                                onValueChange={(value) =>
                                    set("concessionaireEik", value)
                                }
                                required={false}
                                value={state.concessionaireEik}
                            />
                            <TextField
                                characterLimit={closingReportShortTextMaxLength}
                                disabled={disabled}
                                label={fields.concessionaireOtherRegistration}
                                name="concessionaireOtherRegistration"
                                onValueChange={(value) =>
                                    set(
                                        "concessionaireOtherRegistration",
                                        value,
                                    )
                                }
                                required={false}
                                value={state.concessionaireOtherRegistration}
                            />
                            <CountryField
                                disabled={disabled}
                                label={fields.concessionaireNationality}
                                name="concessionaireNationality"
                                onValueChange={(value) =>
                                    set("concessionaireNationality", value)
                                }
                                value={state.concessionaireNationality}
                            />
                        </div>
                        <ChoiceField
                            disabled={disabled}
                            label={fields.concessionaireParticipationForm}
                            name="concessionaireParticipationForm"
                            onValueChange={(value) =>
                                set("concessionaireParticipationForm", value)
                            }
                            options={participationFormOptions}
                            value={state.concessionaireParticipationForm}
                        />
                    </>
                )}
                <YesNoField
                    disabled={disabled}
                    label={fields.concessionaireIsSme}
                    name="concessionaireIsSme"
                    onValueChange={(value) => set("concessionaireIsSme", value)}
                    value={state.concessionaireIsSme}
                />
            </FieldSet>
            <FieldSet>
                <FieldLegend>{t(report.sections.resultsTerm)}</FieldLegend>
                {context.requiresConcessionDuration && (
                    <div className="sm:w-1/2">
                        <WholeNumberField
                            disabled={disabled}
                            label={fields.concessionDurationMonths}
                            name="concessionDurationMonths"
                            onValueChange={(value) =>
                                set("concessionDurationMonths", value)
                            }
                            value={state.concessionDurationMonths}
                        />
                    </div>
                )}
                <YesNoField
                    disabled={disabled}
                    label={fields.hasTermExtensions}
                    name="hasTermExtensions"
                    onValueChange={(value) => set("hasTermExtensions", value)}
                    value={state.hasTermExtensions}
                />
                {state.hasTermExtensions === BOOLEAN_TRUE && (
                    <div className="sm:w-1/2">
                        <WholeNumberField
                            disabled={disabled}
                            label={fields.termExtensionMonths}
                            name="termExtensionMonths"
                            onValueChange={(value) =>
                                set("termExtensionMonths", value)
                            }
                            value={state.termExtensionMonths}
                        />
                    </div>
                )}
            </FieldSet>
        </FormSection>
    );
}

// The numbered, underlined section heading of the procedure's basic data form,
// so the report reads as the same kind of page.
function FormSection({
    title,
    children,
}: {
    readonly title: string;
    readonly children: React.ReactNode;
}) {
    return (
        <section className="grid grid-cols-[minmax(0,1fr)] gap-y-6 gap-x-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                <h2 className="font-bold">{title}</h2>
            </div>
            {children}
        </section>
    );
}
