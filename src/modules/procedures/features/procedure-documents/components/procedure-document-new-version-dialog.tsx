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
import { updateProcedureDocumentCurrentVersionAction } from "../application/update-procedure-document-current-version/update-procedure-document-current-version.action";
import type { UpdateProcedureDocumentCurrentVersionFormInput } from "../application/update-procedure-document-current-version/update-procedure-document-current-version.validation";

export function ProcedureDocumentNewVersionDialog({
    open,
    onOpenChangeAction,
    procedureId,
    procedureDocumentId,
}: {
    readonly open: boolean;
    readonly onOpenChangeAction: (open: boolean) => void;
    readonly procedureId: string;
    readonly procedureDocumentId: string;
}) {
    const t = useTranslator();
    const [documentId, setDocumentId] = useState<string | null>(null);

    const buildInput = useCallback(
        (): UpdateProcedureDocumentCurrentVersionFormInput => ({
            procedureDocumentId,
            documentId: documentId ?? "",
        }),
        [procedureDocumentId, documentId],
    );

    const { isPending, error, reset, formProps } = useFormAction({
        action: updateProcedureDocumentCurrentVersionAction,
        successMessage: str.procedures.documents.newVersion.added,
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
            description={str.procedures.documents.newVersion.description}
            onOpenChangeAction={(next) =>
                next ? onOpenChangeAction(true) : closeDialog()
            }
            open={open}
            title={str.procedures.documents.newVersion.title}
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
                        scopeId={procedureId}
                    />
                </FieldSet>
                <div className="flex justify-end">
                    <Button
                        color="blue"
                        disabled={isPending || !documentId}
                        type="submit"
                    >
                        {t(str.procedures.documents.newVersion.submit)}
                    </Button>
                </div>
            </NkrForm>
        </NkrDialog>
    );
}
