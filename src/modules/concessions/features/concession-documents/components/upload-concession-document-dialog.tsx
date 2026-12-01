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
import { createConcessionDocumentAction } from "../application/create-concession-document/create-concession-document.action";
import type { CreateConcessionDocumentFormInput } from "../application/create-concession-document/create-concession-document.validation";
import { ConcessionDocumentDescriptionMaxLength } from "../domain/concession-document";
import type { ConcessionDocumentType } from "../domain/concession-document-type";

export type ConcessionDocumentTypeOption = {
    readonly label: string;
    readonly value: ConcessionDocumentType;
};

// The type labels are translated by the server parent and handed over ready to
// render: the keyword map reaches the server localization barrel, which cannot
// be pulled into a client bundle.
export function UploadConcessionDocumentDialog({
    concessionId,
    typeOptions,
}: {
    readonly concessionId: string;
    readonly typeOptions: readonly ConcessionDocumentTypeOption[];
}) {
    const t = useTranslator();
    const isLocked = useAwaitingEnrichmentLock();
    const [open, setOpen] = useState(false);
    const [type, setType] = useState("");
    const [description, setDescription] = useState("");
    const [documentId, setDocumentId] = useState<string | null>(null);

    const hasTypesAvailable = typeOptions.length > 0;

    const buildInput = useCallback(
        (): CreateConcessionDocumentFormInput => ({
            concessionId,
            documentId: documentId ?? "",
            type: type as ConcessionDocumentType,
            description,
        }),
        [concessionId, documentId, type, description],
    );

    const { isPending, error, reset, formProps } = useFormAction({
        action: createConcessionDocumentAction,
        successMessage: str.concessions.documents.upload.created,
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
                                  str.concessions.documents.upload
                                      .noTypesAvailable,
                              )
                    }
                    type="button"
                >
                    <IconUpload />
                    {t(str.concessions.documents.upload.trigger)}
                </Button>
            </AwaitingEnrichmentLockTooltip>
            <NkrDialog
                cancel={{ show: false }}
                className="sm:max-w-lg"
                confirm={{ show: false }}
                description={str.concessions.documents.upload.description}
                onOpenChangeAction={(next) =>
                    next ? setOpen(true) : closeDialog()
                }
                open={open}
                title={str.concessions.documents.upload.title}
            >
                <NkrForm className="grid min-w-0 gap-6" {...formProps}>
                    <FieldSet disabled={isPending}>
                        <div className="grid min-w-0 gap-6">
                            <NkrSelect
                                label={t(str.concessions.documents.upload.type)}
                                name="type"
                                onValueChange={(value) => setType(value ?? "")}
                                options={typeOptions}
                                placeholder={t(
                                    str.concessions.documents.upload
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
                                    ConcessionDocumentDescriptionMaxLength
                                }
                                label={t(
                                    str.concessions.documents.upload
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
                                label={t(str.concessions.documents.upload.file)}
                                name="documentId"
                                onClearAction={() => setDocumentId(null)}
                                onUploadedAction={(uploadedDocumentId) =>
                                    setDocumentId(uploadedDocumentId)
                                }
                                required
                                resultError={error}
                                scopeId={concessionId}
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
                                ? t(str.concessions.documents.upload.submitting)
                                : t(str.concessions.documents.upload.submit)}
                        </Button>
                    </div>
                </NkrForm>
            </NkrDialog>
        </>
    );
}
