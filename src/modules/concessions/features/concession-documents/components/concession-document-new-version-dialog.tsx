"use client";

import { useCallback, useState } from "react";

import { useFormAction } from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { allowedDocumentFileOrArchiveContentTypes } from "@/building-blocks/document-client";
import { NkrDialog } from "@/components/dialogs/nkr-dialog";
import { NkrDocumentDrop } from "@/components/forms/nkr-document-drop";
import { NkrForm } from "@/components/forms/nkr-form";
import { Button } from "@/components/ui/button";
import { FieldSet } from "@/components/ui/field";
import { updateConcessionDocumentCurrentVersionAction } from "../application/update-concession-document-current-version/update-concession-document-current-version.action";
import type { UpdateConcessionDocumentCurrentVersionFormInput } from "../application/update-concession-document-current-version/update-concession-document-current-version.validation";

export function ConcessionDocumentNewVersionDialog({
    open,
    onOpenChangeAction,
    concessionId,
    concessionDocumentId,
}: {
    readonly open: boolean;
    readonly onOpenChangeAction: (open: boolean) => void;
    readonly concessionId: string;
    readonly concessionDocumentId: string;
}) {
    const t = useTranslator();
    const [documentId, setDocumentId] = useState<string | null>(null);

    const buildInput = useCallback(
        (): UpdateConcessionDocumentCurrentVersionFormInput => ({
            concessionDocumentId,
            documentId: documentId ?? "",
        }),
        [concessionDocumentId, documentId],
    );

    const { isPending, error, reset, formProps } = useFormAction({
        action: updateConcessionDocumentCurrentVersionAction,
        successMessage: str.concessions.documents.newVersion.added,
        onSuccessAction: () => closeDialog(),
        toInputAction: buildInput,
    });

    function closeDialog() {
        setDocumentId(null);
        reset();
        onOpenChangeAction(false);
    }

    return (
        <NkrDialog
            cancel={{ show: false }}
            className="sm:max-w-lg"
            confirm={{ show: false }}
            description={str.concessions.documents.newVersion.description}
            onOpenChangeAction={(next) =>
                next ? onOpenChangeAction(true) : closeDialog()
            }
            open={open}
            title={str.concessions.documents.newVersion.title}
        >
            <NkrForm className="grid min-w-0 gap-6" {...formProps}>
                <FieldSet disabled={isPending}>
                    <NkrDocumentDrop
                        accept={allowedDocumentFileOrArchiveContentTypes}
                        hint={t(str.core.fileDrop.hintWithArchives)}
                        name="documentId"
                        onClearAction={() => setDocumentId(null)}
                        onUploadedAction={(uploadedDocumentId) =>
                            setDocumentId(uploadedDocumentId)
                        }
                        required
                        resultError={error}
                        scopeId={concessionId}
                    />
                </FieldSet>
                <div className="flex justify-end">
                    <Button
                        color="blue"
                        disabled={isPending || !documentId}
                        type="submit"
                    >
                        {t(str.concessions.documents.newVersion.submit)}
                    </Button>
                </div>
            </NkrForm>
        </NkrDialog>
    );
}
