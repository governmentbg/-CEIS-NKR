"use client";

import { IconDownload, IconTrash } from "@tabler/icons-react";
import { useRouter } from "next/navigation";
import { useCallback, useState, useTransition } from "react";
import { toast } from "sonner";

import {
    formValidationService,
    useFormAction,
    useUnsavedChangesGuard,
} from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import type { ResultError } from "@/building-blocks/domain/result";
import { StringType } from "@/building-blocks/domain/string-type";
import { NkrMessage } from "@/components/common/nkr-message";
import { NkrConfirmationDialog } from "@/components/dialogs/nkr-confirmation-dialog";
import { NkrUnsavedChangesDialog } from "@/components/dialogs/nkr-unsaved-changes-dialog";
import { NkrCheckboxGroup } from "@/components/forms/nkr-checkbox-group";
import { NkrDatePicker } from "@/components/forms/nkr-date-picker";
import { NkrDocumentDrop } from "@/components/forms/nkr-document-drop";
import { NkrForm } from "@/components/forms/nkr-form";
import { NkrTextInput } from "@/components/forms/nkr-input";
import { NkrRadioGroup } from "@/components/forms/nkr-radio-group";
import { NkrSelect } from "@/components/forms/nkr-select";
import { Button } from "@/components/ui/button";
import { FieldSet } from "@/components/ui/field";
import { fillProcedureComplaintAction } from "../application/fill-procedure-complaint/fill-procedure-complaint.action";
import type { FillProcedureComplaintFormInput } from "../application/fill-procedure-complaint/fill-procedure-complaint.validation";
import type {
    ProcedureComplaintDetailView,
    ProcedureComplaintDocumentView,
} from "../application/get-procedure-complaint-view/get-procedure-complaint-view";
import { publishProcedureComplaintAction } from "../application/publish-procedure-complaint/publish-procedure-complaint.action";
import { ComplainantType } from "../domain/complainant-type";
import { complaintAdditionalDocumentsMaxCount } from "../domain/complaint-additional-document";
import {
    type ComplaintDocumentField,
    complaintAllowedContentTypes,
    complaintDocumentField,
    complaintMaxSizeBytes,
} from "../domain/complaint-document";
import {
    ComplaintReviewBody,
    isValidComplaintReviewBody,
} from "../domain/complaint-review-body";
import { ComplaintSubject } from "../domain/complaint-subject";
import { ProcedureComplaintStatus } from "../domain/procedure-complaint-status";
import {
    complainantTypeKeywords,
    complaintRegistrationKeywords,
    complaintReviewBodyKeywords,
    complaintSubjectKeyword,
} from "./complaint-labels";
import { useComplaintDocumentDownload } from "./use-complaint-document-download";

const yesNoValues = { yes: "yes", no: "no" } as const;

type FormState = {
    readonly complainantType: string;
    readonly complainantName: string;
    readonly complainantRepresentative: string;
    readonly isParticipant: string;
    readonly complaintRegNumber: string;
    readonly complaintSubmitDate: Date | null;
    readonly complaintReceiptDate: Date | null;
    readonly reviewBody: string;
    readonly complaintSubject: readonly string[];
    readonly complaintDocumentId: string | null;
    readonly additionalDocuments: readonly ProcedureComplaintDocumentView[];
};

function toYesNo(value: boolean | null): string {
    if (value === null) {
        return "";
    }

    return value ? yesNoValues.yes : yesNoValues.no;
}

function fromYesNo(value: string): boolean | null {
    return value === "" ? null : value === yesNoValues.yes;
}

// Remounts an upload field when the document it holds changes, so its
// show-download-or-drop-zone state is re-derived from the saved file. The field
// name is part of the key because two fields with nothing stored yet would
// otherwise be siblings under the same key.
function documentUploadKey(
    documentField: ComplaintDocumentField,
    documentId: string | null,
): string {
    return `${documentField}-${documentId ?? "empty"}`;
}

function toFormState(complaint: ProcedureComplaintDetailView): FormState {
    return {
        complainantType: complaint.complainantType ?? "",
        complainantName: complaint.complainantName ?? "",
        complainantRepresentative: complaint.complainantRepresentative ?? "",
        isParticipant: toYesNo(complaint.isParticipant),
        complaintRegNumber: complaint.complaintRegNumber ?? "",
        complaintSubmitDate: complaint.complaintSubmitDate,
        complaintReceiptDate: complaint.complaintReceiptDate,
        reviewBody: complaint.reviewBody ?? "",
        complaintSubject: complaint.complaintSubject,
        complaintDocumentId: complaint.complaintDocument?.documentId ?? null,
        additionalDocuments: complaint.additionalDocuments,
    };
}

export function ProcedureComplaintForm({
    complaint,
    isRepeatProcedure,
}: {
    readonly complaint: ProcedureComplaintDetailView;
    readonly isRepeatProcedure: boolean;
}) {
    const t = useTranslator();
    const router = useRouter();
    const [state, setState] = useState<FormState>(() => toFormState(complaint));
    const [publishOpen, setPublishOpen] = useState(false);
    const [publishError, setPublishError] = useState<ResultError | null>(null);
    const [isPublishing, startPublish] = useTransition();
    const [isDirty, setIsDirty] = useState(false);
    const { isDialogOpen, confirmDiscard, keepEditing } =
        useUnsavedChangesGuard({ isDirty });

    function update(changes: Partial<FormState>) {
        setIsDirty(true);
        setState((current) => ({ ...current, ...changes }));
    }

    // Functional updates: a multi-file pick reports its uploads one after the
    // other, and each must build on the list the previous one produced.
    function addAdditionalDocument(document: ProcedureComplaintDocumentView) {
        setIsDirty(true);
        setState((current) => ({
            ...current,
            additionalDocuments: [...current.additionalDocuments, document],
        }));
    }

    function removeAdditionalDocument(documentId: string) {
        setIsDirty(true);
        setState((current) => ({
            ...current,
            additionalDocuments: current.additionalDocuments.filter(
                (document) => document.documentId !== documentId,
            ),
        }));
    }

    const buildInput = useCallback(
        (): FillProcedureComplaintFormInput => ({
            procedureComplaintId: complaint.id,
            complainantType: (state.complainantType as ComplainantType) || null,
            complainantName: state.complainantName,
            complainantRepresentative: state.complainantRepresentative,
            isParticipant: fromYesNo(state.isParticipant),
            complaintRegNumber: state.complaintRegNumber,
            complaintSubmitDate: state.complaintSubmitDate,
            complaintReceiptDate: state.complaintReceiptDate,
            reviewBody: (state.reviewBody as ComplaintReviewBody) || null,
            complaintSubject: state.complaintSubject as ComplaintSubject[],
            complaintDocumentId: state.complaintDocumentId,
            additionalDocumentIds: state.additionalDocuments.map(
                (document) => document.documentId,
            ),
        }),
        [complaint.id, state],
    );

    const {
        isPending: isSaving,
        error: saveError,
        formProps,
    } = useFormAction<FillProcedureComplaintFormInput>({
        action: fillProcedureComplaintAction,
        successMessage: str.procedures.complaints.saved,
        onSuccessAction: () => {
            setIsDirty(false);
            setPublishError(null);
        },
        onErrorAction: toastValidationIssues,
        toInputAction: buildInput,
    });

    // The field errors render inline, but the failing field may be off-screen
    // on a form this long, so a validation failure is also announced.
    function toastValidationIssues(error: ResultError) {
        if ((error.issues?.length ?? 0) > 0) {
            toast.error(t(str.core.validation.invalid));
        }
    }

    // Publishing submits the same form through its own action, so a failure
    // lands on the same fields a failed save would mark.
    function publish() {
        startPublish(async () => {
            const result = await publishProcedureComplaintAction(buildInput());

            if (!result.isSuccess) {
                setPublishError(result.error);
                formValidationService.showToastError(result.error, t, true);
                toastValidationIssues(result.error);
                return;
            }

            setIsDirty(false);
            setPublishError(null);
            toast.success(t(str.procedures.complaints.publish.published));
            router.refresh();
        });
    }

    const error = saveError ?? publishError;
    const isPending = isSaving || isPublishing;
    const isLegalEntity = state.complainantType === ComplainantType.LegalEntity;
    const registrationKeywords = isValidComplaintReviewBody(state.reviewBody)
        ? complaintRegistrationKeywords[state.reviewBody]
        : null;
    const canPublish = complaint.status === ProcedureComplaintStatus.Filled;
    const savedAdditionalDocumentIds = new Set(
        complaint.additionalDocuments.map((document) => document.documentId),
    );

    return (
        <>
            <NkrForm className="grid gap-6" {...formProps} error={error}>
                <p className="text-sm text-muted-foreground">
                    {t(str.procedures.complaints.hints.allOrNothing)}
                </p>

                <FieldSet className="gap-6" disabled={isPending}>
                    <ComplaintCard
                        title={t(
                            str.procedures.complaints.sections.complainant,
                        )}
                    >
                        <div className="grid gap-6 sm:grid-cols-2">
                            <NkrSelect
                                label={t(
                                    str.procedures.complaints.fields
                                        .complainantType,
                                )}
                                name="complainantType"
                                onValueChange={(value) =>
                                    update({ complainantType: value ?? "" })
                                }
                                options={Object.values(ComplainantType).map(
                                    (complainantType) => ({
                                        label: t(
                                            complainantTypeKeywords[
                                                complainantType
                                            ],
                                        ),
                                        value: complainantType,
                                    }),
                                )}
                                required
                                resultError={error}
                                showRequiredMark
                                value={state.complainantType}
                            />
                            <NkrTextInput
                                autoComplete="off"
                                characterLimit={StringType.Text500}
                                description={t(
                                    isLegalEntity
                                        ? str.procedures.complaints.hints
                                              .complainantNameLegalEntity
                                        : str.procedures.complaints.hints
                                              .complainantNameNaturalPerson,
                                )}
                                label={t(
                                    str.procedures.complaints.fields
                                        .complainantName,
                                )}
                                name="complainantName"
                                onChange={(event) =>
                                    update({
                                        complainantName: event.target.value,
                                    })
                                }
                                required
                                resultError={error}
                                showRequiredMark
                                value={state.complainantName}
                            />
                            {isLegalEntity && (
                                <NkrTextInput
                                    autoComplete="off"
                                    characterLimit={StringType.Text100}
                                    label={t(
                                        str.procedures.complaints.fields
                                            .complainantRepresentative,
                                    )}
                                    name="complainantRepresentative"
                                    onChange={(event) =>
                                        update({
                                            complainantRepresentative:
                                                event.target.value,
                                        })
                                    }
                                    required
                                    resultError={error}
                                    showRequiredMark
                                    value={state.complainantRepresentative}
                                />
                            )}
                        </div>
                        <NkrRadioGroup
                            disabled={isPending}
                            label={t(
                                str.procedures.complaints.fields.isParticipant,
                            )}
                            name="isParticipant"
                            onValueChange={(value) =>
                                update({ isParticipant: value })
                            }
                            options={yesNoOptions(t)}
                            required
                            resultError={error}
                            showRequiredMark
                            value={state.isParticipant || null}
                        />
                    </ComplaintCard>

                    <ComplaintCard
                        title={t(
                            str.procedures.complaints.sections.complaintData,
                        )}
                    >
                        <div className="grid gap-6 sm:grid-cols-2">
                            <NkrSelect
                                label={t(
                                    str.procedures.complaints.fields.reviewBody,
                                )}
                                name="reviewBody"
                                onValueChange={(value) =>
                                    update({ reviewBody: value ?? "" })
                                }
                                options={Object.values(ComplaintReviewBody).map(
                                    (reviewBody) => ({
                                        label: t(
                                            complaintReviewBodyKeywords[
                                                reviewBody
                                            ],
                                        ),
                                        value: reviewBody,
                                    }),
                                )}
                                required
                                resultError={error}
                                showRequiredMark
                                value={state.reviewBody}
                            />
                        </div>

                        {registrationKeywords && (
                            <div className="grid gap-6 sm:grid-cols-3">
                                <NkrTextInput
                                    autoComplete="off"
                                    characterLimit={StringType.Text100}
                                    description={t(
                                        registrationKeywords.regNumberHint,
                                    )}
                                    label={t(registrationKeywords.regNumber)}
                                    name="complaintRegNumber"
                                    onChange={(event) =>
                                        update({
                                            complaintRegNumber:
                                                event.target.value,
                                        })
                                    }
                                    required
                                    resultError={error}
                                    showRequiredMark
                                    value={state.complaintRegNumber}
                                />
                                <NkrDatePicker
                                    label={registrationKeywords.submitDate}
                                    name="complaintSubmitDate"
                                    onValueChange={(value) =>
                                        update({
                                            complaintSubmitDate: value ?? null,
                                        })
                                    }
                                    required
                                    resultError={error}
                                    showRequiredMark
                                    value={state.complaintSubmitDate}
                                />
                                <NkrDatePicker
                                    label={
                                        str.procedures.complaints.fields
                                            .complaintReceiptDate
                                    }
                                    name="complaintReceiptDate"
                                    onValueChange={(value) =>
                                        update({
                                            complaintReceiptDate: value ?? null,
                                        })
                                    }
                                    required
                                    resultError={error}
                                    showRequiredMark
                                    value={state.complaintReceiptDate}
                                />
                            </div>
                        )}

                        <NkrCheckboxGroup
                            disabled={isPending}
                            label={t(
                                str.procedures.complaints.fields
                                    .complaintSubject,
                            )}
                            name="complaintSubject"
                            onValuesChange={(values) =>
                                update({ complaintSubject: values })
                            }
                            options={Object.values(ComplaintSubject).map(
                                (subject) => ({
                                    label: t(
                                        complaintSubjectKeyword(
                                            subject,
                                            isRepeatProcedure,
                                        ),
                                    ),
                                    value: subject,
                                }),
                            )}
                            required
                            resultError={error}
                            showRequiredMark
                            values={state.complaintSubject}
                        />
                    </ComplaintCard>
                </FieldSet>

                {/* Outside the fieldset: a disabled <fieldset> would also disable
                    the download buttons, which must stay usable while a save or a
                    publish is pending. */}
                <ComplaintCard
                    title={t(str.procedures.complaints.sections.documents)}
                >
                    <p className="text-sm text-muted-foreground">
                        {t(str.procedures.complaints.hints.documents)}
                    </p>
                    <div className="grid gap-6">
                        <div className="grid gap-3">
                            <NkrMessage
                                description={
                                    str.procedures.complaints.fields
                                        .complaintDocumentPublicNotice
                                }
                                variant="info"
                            />
                            <ComplaintDocumentUpload
                                disabled={isPending}
                                documentField={complaintDocumentField.complaint}
                                documentName={
                                    complaint.complaintDocument?.documentName ??
                                    null
                                }
                                downloadLabel={t(
                                    str.procedures.complaints.download
                                        .complaint,
                                )}
                                key={documentUploadKey(
                                    complaintDocumentField.complaint,
                                    complaint.complaintDocument?.documentId ??
                                        null,
                                )}
                                label={t(
                                    str.procedures.complaints.fields
                                        .complaintDocument,
                                )}
                                name="complaintDocumentId"
                                onDocumentChangeAction={(documentId) =>
                                    update({ complaintDocumentId: documentId })
                                }
                                procedureComplaintId={complaint.id}
                                required
                                resultError={error}
                            />
                        </div>
                        <AdditionalDocumentsField
                            disabled={isPending}
                            documents={state.additionalDocuments}
                            onAddDocumentAction={addAdditionalDocument}
                            onRemoveDocumentAction={removeAdditionalDocument}
                            procedureComplaintId={complaint.id}
                            resultError={error}
                            savedDocumentIds={savedAdditionalDocumentIds}
                        />
                    </div>
                </ComplaintCard>

                <div className="flex flex-wrap justify-end gap-3">
                    <Button
                        color="blue"
                        disabled={isPending}
                        emphasis={canPublish ? "secondary" : "primary"}
                        type="submit"
                    >
                        {t(
                            isSaving
                                ? str.procedures.complaints.saving
                                : str.procedures.complaints.save,
                        )}
                    </Button>
                    {canPublish && (
                        <Button
                            color="orange"
                            disabled={isPending}
                            onClick={() => setPublishOpen(true)}
                            type="button"
                        >
                            {t(
                                isPublishing
                                    ? str.procedures.complaints.publish
                                          .submitting
                                    : str.procedures.complaints.publish.trigger,
                            )}
                        </Button>
                    )}
                </div>
            </NkrForm>

            <NkrConfirmationDialog
                cancel={{ disabled: isPublishing }}
                confirm={{
                    color: "orange",
                    disabled: isPublishing,
                    labelKeyword: str.procedures.complaints.publish.confirm,
                    onClick: () => {
                        publish();
                        setPublishOpen(false);
                    },
                }}
                description={str.procedures.complaints.publish.description}
                keywords={[]}
                onOpenChangeAction={setPublishOpen}
                open={publishOpen}
                title={str.procedures.complaints.publish.title}
            />
            <NkrUnsavedChangesDialog
                onDiscardAction={confirmDiscard}
                onKeepEditingAction={keepEditing}
                open={isDialogOpen}
            />
        </>
    );
}

function yesNoOptions(t: ReturnType<typeof useTranslator>) {
    return [
        {
            label: t(str.procedures.complaints.participant.yes),
            value: yesNoValues.yes,
        },
        {
            label: t(str.procedures.complaints.participant.no),
            value: yesNoValues.no,
        },
    ];
}

function ComplaintCard({
    title,
    children,
}: {
    readonly title: string;
    readonly children: React.ReactNode;
}) {
    return (
        <section className="grid gap-6 rounded-lg border border-blacks-200 p-6">
            <h2 className="font-bold text-blue-900">{title}</h2>
            {children}
        </section>
    );
}

// An already-stored file is shown as a download link with the option to replace
// it; a field with nothing stored shows the upload drop zone. Disabling locks
// replacing and uploading but never downloading.
function ComplaintDocumentUpload({
    procedureComplaintId,
    disabled,
    documentField,
    documentName,
    downloadLabel,
    label,
    name,
    onDocumentChangeAction,
    required,
    resultError,
}: {
    readonly procedureComplaintId: string;
    readonly disabled: boolean;
    readonly documentField: ComplaintDocumentField;
    readonly documentName: string | null;
    readonly downloadLabel: string;
    readonly label: string;
    readonly name: string;
    readonly onDocumentChangeAction: (documentId: string | null) => void;
    readonly required?: boolean;
    readonly resultError: ResultError | null;
}) {
    const t = useTranslator();
    const { isDownloading, download } =
        useComplaintDocumentDownload(procedureComplaintId);
    const [isReplacing, setIsReplacing] = useState(documentName === null);

    if (!isReplacing && documentName !== null) {
        return (
            <div className="grid min-w-0 content-start gap-2">
                <span className="text-sm font-bold text-blue-900">{label}</span>
                <span className="truncate text-sm">{documentName}</span>
                <div className="flex flex-wrap gap-2">
                    <Button
                        color="blue"
                        disabled={isDownloading}
                        emphasis="tertiary"
                        onClick={() => download(documentField)}
                        size="sm"
                        type="button"
                    >
                        <IconDownload />
                        {downloadLabel}
                    </Button>
                    <Button
                        color="blue"
                        disabled={disabled}
                        emphasis="tertiary"
                        onClick={() => setIsReplacing(true)}
                        size="sm"
                        type="button"
                    >
                        {t(str.core.fileDrop.prompt)}
                    </Button>
                </div>
            </div>
        );
    }

    return (
        <NkrDocumentDrop
            accept={complaintAllowedContentTypes}
            disabled={disabled}
            label={label}
            maxSizeBytes={complaintMaxSizeBytes}
            name={name}
            onClearAction={() => onDocumentChangeAction(null)}
            onUploadedAction={(documentId) =>
                onDocumentChangeAction(documentId)
            }
            required={required}
            resultError={resultError}
            scopeId={procedureComplaintId}
            showRequiredMark={required}
        />
    );
}

// The accompanying documents: one row per file with its name, a download for
// the files the complaint already holds, and a remove; one drop zone takes any
// number of files at once until the cap. The list is sent with the rest of the
// form, so a removed row is unlinked only when the form is saved.
function AdditionalDocumentsField({
    procedureComplaintId,
    disabled,
    documents,
    savedDocumentIds,
    onAddDocumentAction,
    onRemoveDocumentAction,
    resultError,
}: {
    readonly procedureComplaintId: string;
    readonly disabled: boolean;
    readonly documents: readonly ProcedureComplaintDocumentView[];
    readonly savedDocumentIds: ReadonlySet<string>;
    readonly onAddDocumentAction: (
        document: ProcedureComplaintDocumentView,
    ) => void;
    readonly onRemoveDocumentAction: (documentId: string) => void;
    readonly resultError: ResultError | null;
}) {
    const t = useTranslator();
    const { isDownloading, download } =
        useComplaintDocumentDownload(procedureComplaintId);
    const remainingSlots =
        complaintAdditionalDocumentsMaxCount - documents.length;

    return (
        <div className="grid gap-3">
            <span className="text-sm font-bold text-blue-900">
                {t(str.procedures.complaints.fields.additionalDocuments)}
            </span>
            {documents.length > 0 && (
                <ul className="grid gap-2">
                    {documents.map((document) => (
                        <li
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-blacks-200 px-3 py-2"
                            key={document.documentId}
                        >
                            <span className="min-w-0 truncate text-sm">
                                {document.documentName}
                            </span>
                            <div className="flex shrink-0 gap-2">
                                {savedDocumentIds.has(document.documentId) && (
                                    <Button
                                        color="blue"
                                        disabled={isDownloading}
                                        emphasis="tertiary"
                                        onClick={() =>
                                            download(
                                                complaintDocumentField.additional,
                                                document.documentId,
                                            )
                                        }
                                        size="sm"
                                        type="button"
                                    >
                                        <IconDownload />
                                        {t(
                                            str.procedures.complaints.download
                                                .additional,
                                        )}
                                    </Button>
                                )}
                                <Button
                                    color="red"
                                    disabled={disabled}
                                    emphasis="tertiary"
                                    onClick={() =>
                                        onRemoveDocumentAction(
                                            document.documentId,
                                        )
                                    }
                                    size="sm"
                                    type="button"
                                >
                                    <IconTrash />
                                    {t(
                                        str.procedures.complaints
                                            .additionalDocuments.remove,
                                    )}
                                </Button>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
            {remainingSlots <= 0 ? (
                <p className="text-sm text-muted-foreground">
                    {t(
                        str.procedures.complaints.additionalDocuments
                            .limitReached,
                    )}
                </p>
            ) : (
                <NkrDocumentDrop
                    accept={complaintAllowedContentTypes}
                    disabled={disabled}
                    label={t(str.procedures.complaints.additionalDocuments.add)}
                    maxFiles={remainingSlots}
                    maxSizeBytes={complaintMaxSizeBytes}
                    multiple
                    name="additionalDocumentIds"
                    onUploadedAction={(documentId, file) =>
                        onAddDocumentAction({
                            documentId,
                            documentName: file.name,
                        })
                    }
                    resultError={resultError}
                    scopeId={procedureComplaintId}
                />
            )}
        </div>
    );
}
