"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { formValidationService } from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { downloadFileFromUrl } from "@/building-blocks/document-client";
import {
    NkrDropdownMenu,
    NkrDropdownMenuItem,
    NkrDropdownMenuSeparator,
} from "@/components/common/nkr-dropdown-menu";
import { NkrConfirmationDialog } from "@/components/dialogs/nkr-confirmation-dialog";
import { getProcedureDocumentEntryDownloadUrlAction } from "../application/get-procedure-document-entry-download-url/get-procedure-document-entry-download-url.action";
import { updateProcedureDocumentStatusAction } from "../application/update-procedure-document-status/update-procedure-document-status.action";
import type { ProcedureDocumentListItem } from "../infrastructure/procedure-document-read-only-repository";
import { ProcedureDocumentDescriptionDialog } from "./procedure-document-description-dialog";
import { ProcedureDocumentNewVersionDialog } from "./procedure-document-new-version-dialog";
import { ProcedureDocumentVersionsDialog } from "./procedure-document-versions-dialog";

export function ProcedureDocumentActionsMenu({
    procedureId,
    document,
    canManage,
    canDelete,
}: {
    readonly procedureId: string;
    readonly document: ProcedureDocumentListItem;
    readonly canManage: boolean;
    readonly canDelete: boolean;
}) {
    const t = useTranslator();
    const [isDownloadPending, startDownloadTransition] = useTransition();
    const [isDeletePending, startDeleteTransition] = useTransition();
    const [versionsOpen, setVersionsOpen] = useState(false);
    const [newVersionOpen, setNewVersionOpen] = useState(false);
    const [descriptionOpen, setDescriptionOpen] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);

    const activeVersion = document.versions.find((version) => version.isActive);
    const hasHistory = document.versions.length > 1;

    function download(procedureDocumentEntryId: string) {
        startDownloadTransition(async () => {
            const result = await getProcedureDocumentEntryDownloadUrlAction({
                procedureDocumentId: document.id,
                procedureDocumentEntryId,
            });

            if (!result.isSuccess) {
                formValidationService.showToastError(result.error, t, true);
                return;
            }

            if (!(await downloadFileFromUrl(result.value.url))) {
                toast.error(t(str.core.documents.downloadFailed));
            }
        });
    }

    function deleteDocument() {
        startDeleteTransition(async () => {
            const result = await updateProcedureDocumentStatusAction({
                procedureDocumentId: document.id,
            });

            if (!result.isSuccess) {
                formValidationService.showToastError(result.error, t, true);
                return;
            }

            setDeleteOpen(false);
            toast.success(t(str.procedures.documents.delete.deleted));
        });
    }

    return (
        <>
            <NkrDropdownMenu triggerLabel={str.procedures.documents.actions}>
                {activeVersion && (
                    <NkrDropdownMenuItem
                        disabled={isDownloadPending}
                        label={str.procedures.documents.download.trigger}
                        onClick={() => download(activeVersion.entryId)}
                    />
                )}
                {hasHistory && (
                    <NkrDropdownMenuItem
                        label={str.procedures.documents.versions.trigger}
                        onClick={() => setVersionsOpen(true)}
                    />
                )}
                {canManage && (
                    <NkrDropdownMenuItem
                        label={str.procedures.documents.newVersion.trigger}
                        onClick={() => setNewVersionOpen(true)}
                    />
                )}
                {canManage && (
                    <NkrDropdownMenuItem
                        label={str.procedures.documents.editDescription.trigger}
                        onClick={() => setDescriptionOpen(true)}
                    />
                )}
                {canManage && canDelete && <NkrDropdownMenuSeparator />}
                {canManage && canDelete && (
                    <NkrDropdownMenuItem
                        label={str.procedures.documents.delete.trigger}
                        onClick={() => setDeleteOpen(true)}
                        variant="destructive"
                    />
                )}
            </NkrDropdownMenu>

            <ProcedureDocumentVersionsDialog
                isDownloadPending={isDownloadPending}
                onDownloadAction={download}
                onOpenChangeAction={setVersionsOpen}
                open={versionsOpen}
                versions={document.versions}
            />

            {canManage && (
                <ProcedureDocumentNewVersionDialog
                    onOpenChangeAction={setNewVersionOpen}
                    open={newVersionOpen}
                    procedureDocumentId={document.id}
                    procedureId={procedureId}
                />
            )}

            {canManage && (
                <ProcedureDocumentDescriptionDialog
                    description={document.description}
                    onOpenChangeAction={setDescriptionOpen}
                    open={descriptionOpen}
                    procedureDocumentId={document.id}
                />
            )}

            {canManage && canDelete && (
                <NkrConfirmationDialog
                    cancel={{ disabled: isDeletePending }}
                    confirm={{
                        color: "red",
                        labelKeyword: str.procedures.documents.delete.trigger,
                        disabled: isDeletePending,
                        onClick: deleteDocument,
                    }}
                    description={
                        str.procedures.documents.delete.confirmDescription
                    }
                    keywords={[]}
                    onOpenChangeAction={setDeleteOpen}
                    open={deleteOpen}
                    title={str.procedures.documents.delete.confirmTitle}
                />
            )}
        </>
    );
}
