"use client";

import { IconUpload } from "@tabler/icons-react";
import { useCallback, useState } from "react";
import { useFormAction } from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { allowedDocumentFileOrArchiveContentTypes } from "@/building-blocks/document-client";
import {
    AwaitingEnrichmentLockTooltip,
    useAwaitingEnrichmentLock,
} from "@/components/common/awaiting-enrichment-lock";
import { NkrDialog } from "@/components/dialogs/nkr-dialog";
import { NkrDocumentDrop } from "@/components/forms/nkr-document-drop";
import { NkrForm } from "@/components/forms/nkr-form";
import { NkrTextInput } from "@/components/forms/nkr-input";
import { NkrSelect } from "@/components/forms/nkr-select";
import { Button } from "@/components/ui/button";
import { FieldSet } from "@/components/ui/field";
import { createProcedureDocumentAction } from "../application/create-procedure-document/create-procedure-document.action";
import type { CreateProcedureDocumentFormInput } from "../application/create-procedure-document/create-procedure-document.validation";
import { ProcedureDocumentDescriptionMaxLength } from "../domain/procedure-document";
import type { ProcedureDocumentType } from "../domain/procedure-document-type";

export type ProcedureDocumentTypeOption = {
    readonly label: string;
    readonly value: ProcedureDocumentType;
};

// The type labels are translated by the server parent and handed over ready to
// render: the keyword map reaches the server localization barrel, which cannot
// be pulled into a client bundle.
export function UploadProcedureDocumentDialog({
    procedureId,
    typeOptions,
}: {
    readonly procedureId: string;
    readonly typeOptions: readonly ProcedureDocumentTypeOption[];
}) {
    const t = useTranslator();
    const isLocked = useAwaitingEnrichmentLock();
    const [open, setOpen] = useState(false);
    const [type, setType] = useState("");
    const [description, setDescription] = useState("");
    const [documentId, setDocumentId] = useState<string | null>(null);

    const hasTypesAvailable = typeOptions.length > 0;

    const buildInput = useCallback(
        (): CreateProcedureDocumentFormInput => ({
            procedureId,
            documentId: documentId ?? "",
            type: type as ProcedureDocumentType,
            description,
        }),
        [procedureId, documentId, type, description],
    );

    const { isPending, error, reset, formProps } = useFormAction({
        action: createProcedureDocumentAction,
        successMessage: str.procedures.documents.upload.created,
        onSuccessAction: () => closeDialog(),
        toInputAction: buildInput,
    });

    function closeDialog() {
        setOpen(false);
        setType("");
        setDescription("");
        setDocumentId(null);
        reset();
    }

    return (
        <>
            <AwaitingEnrichmentLockTooltip isLocked={isLocked}>
                <Button
                    color="blue"
                    disabled={!hasTypesAvailable || isLocked}
                    onClick={() => setOpen(true)}
                    title={
                        hasTypesAvailable
                            ? undefined
                            : t(
                                  str.procedures.documents.upload
                                      .noTypesAvailable,
                              )
                    }
                    type="button"
                >
                    <IconUpload />
                    {t(str.procedures.documents.upload.trigger)}
                </Button>
            </AwaitingEnrichmentLockTooltip>
            <NkrDialog
                className="sm:max-w-lg"
                description={str.procedures.documents.upload.description}
                onOpenChangeAction={(next) =>
                    next ? setOpen(true) : closeDialog()
                }
                open={open}
                title={str.procedures.documents.upload.title}
                cancel={{ show: false }}
                confirm={{ show: false }}
            >
                <NkrForm className="grid min-w-0 gap-6" {...formProps}>
                    <FieldSet disabled={isPending}>
                        <div className="grid min-w-0 gap-6">
                            <NkrSelect
                                label={t(str.procedures.documents.upload.type)}
                                name="type"
                                onValueChange={(value) => setType(value ?? "")}
                                options={typeOptions}
                                placeholder={t(
                                    str.procedures.documents.upload
                                        .typePlaceholder,
                                )}
                                required
                                resultError={error}
                                showRequiredMark
                                value={type}
                            />
                            <NkrTextInput
                                autoComplete="off"
                                characterLimit={
                                    ProcedureDocumentDescriptionMaxLength
                                }
                                label={t(
                                    str.procedures.documents.upload
                                        .documentDescription,
                                )}
                                name="description"
                                onChange={(event) =>
                                    setDescription(event.target.value)
                                }
                                required
                                resultError={error}
                                showRequiredMark
                                value={description}
                            />
                            <NkrDocumentDrop
                                accept={
                                    allowedDocumentFileOrArchiveContentTypes
                                }
                                hint={t(str.core.fileDrop.hintWithArchives)}
                                label={t(str.procedures.documents.upload.file)}
                                name="documentId"
                                onClearAction={() => setDocumentId(null)}
                                onUploadedAction={(uploadedDocumentId) =>
                                    setDocumentId(uploadedDocumentId)
                                }
                                required
                                resultError={error}
                                scopeId={procedureId}
                                showRequiredMark
                            />
                        </div>
                    </FieldSet>
                    <div className="flex justify-end">
                        <Button
                            color="blue"
                            disabled={isPending || !documentId || !type}
                            type="submit"
                        >
                            {isPending
                                ? t(str.procedures.documents.upload.submitting)
                                : t(str.procedures.documents.upload.submit)}
                        </Button>
                    </div>
                </NkrForm>
            </NkrDialog>
        </>
    );
}
