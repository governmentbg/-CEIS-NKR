"use client";

import { IconPlus } from "@tabler/icons-react";
import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";

import {
    useFormAction,
    useUnsavedChangesGuard,
} from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { StringType } from "@/building-blocks/domain/string-type";
import { NkrConfirmationDialog } from "@/components/dialogs/nkr-confirmation-dialog";
import { NkrUnsavedChangesDialog } from "@/components/dialogs/nkr-unsaved-changes-dialog";
import { NkrDatePicker } from "@/components/forms/nkr-date-picker";
import { NkrDocumentDrop } from "@/components/forms/nkr-document-drop";
import { NkrForm } from "@/components/forms/nkr-form";
import { NkrTextInput } from "@/components/forms/nkr-input";
import { NkrSelect } from "@/components/forms/nkr-select";
import { Button } from "@/components/ui/button";
import { FieldSet } from "@/components/ui/field";
import { addProcedureComplaintDecisionAction } from "../application/add-procedure-complaint-decision/add-procedure-complaint-decision.action";
import type { AddProcedureComplaintDecisionFormInput } from "../application/add-procedure-complaint-decision/add-procedure-complaint-decision.validation";
import {
    complaintAllowedContentTypes,
    complaintMaxSizeBytes,
} from "../domain/complaint-document";
import { ComplaintReviewBody } from "../domain/complaint-review-body";
import { ProcedureComplaintDecisionType } from "../domain/procedure-complaint-decision-type";
import {
    complaintDecisionTypeKeywords,
    complaintReviewBodyKeywords,
} from "./complaint-labels";

const decisions = str.procedures.complaints.decisions;

// «Добавяне на решение» and «Добавяне на определение» open the same inline card;
// «Запази» sits behind a confirmation, because a saved decision or ruling is
// frozen and public at once.
export function AddProcedureComplaintDecisionForm({
    procedureComplaintId,
}: {
    readonly procedureComplaintId: string;
}) {
    const t = useTranslator();
    const [openType, setOpenType] =
        useState<ProcedureComplaintDecisionType | null>(null);

    if (openType === null) {
        return (
            <div className="flex flex-wrap gap-3">
                {Object.values(ProcedureComplaintDecisionType).map((type) => (
                    <Button
                        color="blue"
                        key={type}
                        onClick={() => setOpenType(type)}
                        type="button"
                    >
                        <IconPlus />
                        {t(complaintDecisionTypeKeywords[type].add)}
                    </Button>
                ))}
            </div>
        );
    }

    return (
        <AddDecisionCard
            onCloseAction={() => setOpenType(null)}
            procedureComplaintId={procedureComplaintId}
            type={openType}
        />
    );
}

function AddDecisionCard({
    procedureComplaintId,
    type,
    onCloseAction,
}: {
    readonly procedureComplaintId: string;
    readonly type: ProcedureComplaintDecisionType;
    readonly onCloseAction: () => void;
}) {
    const t = useTranslator();
    const router = useRouter();
    const labels = complaintDecisionTypeKeywords[type];
    const formRef = useRef<HTMLFormElement>(null);
    const isConfirmedRef = useRef(false);
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [reviewBody, setReviewBody] = useState("");
    const [decisionNumber, setDecisionNumber] = useState("");
    const [decisionDate, setDecisionDate] = useState<Date | null>(null);
    const [documentId, setDocumentId] = useState<string | null>(null);
    const [isDirty, setIsDirty] = useState(false);
    const {
        isDialogOpen,
        guard: guardDiscard,
        confirmDiscard,
        keepEditing,
    } = useUnsavedChangesGuard({ isDirty });

    const buildInput = useCallback(
        (): AddProcedureComplaintDecisionFormInput => ({
            procedureComplaintId,
            type,
            reviewBody: (reviewBody as ComplaintReviewBody) || null,
            decisionNumber,
            decisionDate,
            documentId,
        }),
        [
            decisionDate,
            decisionNumber,
            documentId,
            procedureComplaintId,
            reviewBody,
            type,
        ],
    );

    const { isPending, error, formProps } = useFormAction<
        AddProcedureComplaintDecisionFormInput,
        { decisionId: string }
    >({
        action: addProcedureComplaintDecisionAction,
        successMessage: labels.saved,
        onSuccessAction: () => {
            onCloseAction();
            router.refresh();
        },
        toInputAction: buildInput,
    });

    function submitConfirmed(event: React.FormEvent<HTMLFormElement>) {
        if (!isConfirmedRef.current) {
            event.preventDefault();
            setConfirmOpen(true);
            return;
        }

        isConfirmedRef.current = false;
        formProps.onSubmit(event);
    }

    return (
        <>
            <NkrForm
                className="grid gap-6 rounded-lg border border-blacks-200 p-6"
                ref={formRef}
                {...formProps}
                onSubmit={submitConfirmed}
            >
                <h2 className="font-bold text-blue-900">{t(labels.add)}</h2>

                <FieldSet className="gap-6" disabled={isPending}>
                    <div className="grid gap-6 sm:grid-cols-2">
                        <NkrSelect
                            label={t(labels.fields.reviewBody)}
                            name="reviewBody"
                            onValueChange={(value) => {
                                setIsDirty(true);
                                setReviewBody(value ?? "");
                            }}
                            options={Object.values(ComplaintReviewBody).map(
                                (body) => ({
                                    label: t(complaintReviewBodyKeywords[body]),
                                    value: body,
                                }),
                            )}
                            required
                            resultError={error}
                            showRequiredMark
                            value={reviewBody}
                        />
                        <NkrTextInput
                            autoComplete="off"
                            characterLimit={StringType.Text25}
                            label={t(labels.fields.number)}
                            name="decisionNumber"
                            onChange={(event) => {
                                setIsDirty(true);
                                setDecisionNumber(event.target.value);
                            }}
                            required
                            resultError={error}
                            showRequiredMark
                            value={decisionNumber}
                        />
                        <NkrDatePicker
                            label={labels.fields.date}
                            name="decisionDate"
                            onValueChange={(value) => {
                                setIsDirty(true);
                                setDecisionDate(value ?? null);
                            }}
                            required
                            resultError={error}
                            showRequiredMark
                            value={decisionDate}
                        />
                    </div>
                </FieldSet>

                <NkrDocumentDrop
                    accept={complaintAllowedContentTypes}
                    disabled={isPending}
                    label={t(labels.fields.document)}
                    maxSizeBytes={complaintMaxSizeBytes}
                    name="documentId"
                    onClearAction={() => {
                        setIsDirty(true);
                        setDocumentId(null);
                    }}
                    onUploadedAction={(uploadedDocumentId) => {
                        setIsDirty(true);
                        setDocumentId(uploadedDocumentId);
                    }}
                    required
                    resultError={error}
                    scopeId={procedureComplaintId}
                    showRequiredMark
                />

                <div className="flex flex-wrap justify-end gap-3">
                    <Button
                        color="blue"
                        disabled={isPending}
                        emphasis="secondary"
                        onClick={() => guardDiscard(onCloseAction)}
                        type="button"
                    >
                        {t(decisions.cancel)}
                    </Button>
                    <Button
                        color="orange"
                        disabled={isPending}
                        onClick={() => setConfirmOpen(true)}
                        type="button"
                    >
                        {t(isPending ? decisions.saving : decisions.save)}
                    </Button>
                </div>
            </NkrForm>

            <NkrConfirmationDialog
                confirm={{
                    color: "orange",
                    labelKeyword: decisions.save,
                    // The dialog's job ends with the confirmation, so it closes
                    // as soon as the submission is dispatched. Per-field errors
                    // belong on the form behind it, where the fields are.
                    onClick: () => {
                        isConfirmedRef.current = true;
                        formRef.current?.requestSubmit();
                        setConfirmOpen(false);
                    },
                }}
                description={labels.confirm.description}
                keywords={[]}
                onOpenChangeAction={setConfirmOpen}
                open={confirmOpen}
                title={labels.confirm.title}
            />
            <NkrUnsavedChangesDialog
                onDiscardAction={confirmDiscard}
                onKeepEditingAction={keepEditing}
                open={isDialogOpen}
            />
        </>
    );
}
