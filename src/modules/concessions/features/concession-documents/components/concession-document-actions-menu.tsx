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
    AwaitingEnrichmentLockTooltip,
    useAwaitingEnrichmentLock,
} from "@/components/common/awaiting-enrichment-lock";
import {
    NkrDropdownMenu,
    NkrDropdownMenuItem,
    NkrDropdownMenuSeparator,
} from "@/components/common/nkr-dropdown-menu";
import { NkrConfirmationDialog } from "@/components/dialogs/nkr-confirmation-dialog";
import { getConcessionDocumentEntryDownloadUrlAction } from "../application/get-concession-document-entry-download-url/get-concession-document-entry-download-url.action";
import { updateConcessionDocumentStatusAction } from "../application/update-concession-document-status/update-concession-document-status.action";
import type { ConcessionDocumentListItem } from "../infrastructure/concession-document-read-only-repository";
import { ConcessionDocumentDescriptionDialog } from "./concession-document-description-dialog";
import { ConcessionDocumentNewVersionDialog } from "./concession-document-new-version-dialog";
import { ConcessionDocumentVersionsDialog } from "./concession-document-versions-dialog";

function EnrichmentLockableMenuItem(
    props: React.ComponentProps<typeof NkrDropdownMenuItem>,
) {
    const isLocked = useAwaitingEnrichmentLock();

    return (
        <AwaitingEnrichmentLockTooltip className="flex" isLocked={isLocked}>
            <NkrDropdownMenuItem
                {...props}
                className="w-full"
                disabled={isLocked}
            />
        </AwaitingEnrichmentLockTooltip>
    );
}

export function ConcessionDocumentActionsMenu({
    concessionId,
    document,
    canManage,
    canDelete,
}: {
    readonly concessionId: string;
    readonly document: ConcessionDocumentListItem;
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

    function download(concessionDocumentEntryId: string) {
        startDownloadTransition(async () => {
            const result = await getConcessionDocumentEntryDownloadUrlAction({
                concessionDocumentId: document.id,
                concessionDocumentEntryId,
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
            const result = await updateConcessionDocumentStatusAction({
                concessionDocumentId: document.id,
            });

            if (!result.isSuccess) {
                formValidationService.showToastError(result.error, t, true);
                return;
            }

            setDeleteOpen(false);
            toast.success(t(str.concessions.documents.delete.deleted));
        });
    }

    return (
        <>
            <NkrDropdownMenu triggerLabel={str.concessions.documents.actions}>
                {activeVersion && (
                    <NkrDropdownMenuItem
                        disabled={isDownloadPending}
                        label={str.concessions.documents.download.trigger}
                        onClick={() => download(activeVersion.entryId)}
                    />
                )}
                {hasHistory && (
                    <NkrDropdownMenuItem
                        label={str.concessions.documents.versions.trigger}
                        onClick={() => setVersionsOpen(true)}
                    />
                )}
                {canManage && (
                    <EnrichmentLockableMenuItem
                        label={str.concessions.documents.newVersion.trigger}
                        onClick={() => setNewVersionOpen(true)}
                    />
                )}
                {canManage && (
                    <EnrichmentLockableMenuItem
                        label={
                            str.concessions.documents.editDescription.trigger
                        }
                        onClick={() => setDescriptionOpen(true)}
                    />
                )}
                {canManage && canDelete && <NkrDropdownMenuSeparator />}
                {canManage && canDelete && (
                    <EnrichmentLockableMenuItem
                        label={str.concessions.documents.delete.trigger}
                        onClick={() => setDeleteOpen(true)}
                        variant="destructive"
                    />
                )}
            </NkrDropdownMenu>

            <ConcessionDocumentVersionsDialog
                isDownloadPending={isDownloadPending}
                onDownloadAction={download}
                onOpenChangeAction={setVersionsOpen}
                open={versionsOpen}
                versions={document.versions}
            />

            {canManage && (
                <ConcessionDocumentNewVersionDialog
                    concessionDocumentId={document.id}
                    concessionId={concessionId}
                    onOpenChangeAction={setNewVersionOpen}
                    open={newVersionOpen}
                />
            )}

            {canManage && (
                <ConcessionDocumentDescriptionDialog
                    concessionDocumentId={document.id}
                    description={document.description}
                    onOpenChangeAction={setDescriptionOpen}
                    open={descriptionOpen}
                />
            )}

            {canManage && canDelete && (
                <NkrConfirmationDialog
                    cancel={{ disabled: isDeletePending }}
                    confirm={{
                        color: "red",
                        labelKeyword: str.concessions.documents.delete.trigger,
                        disabled: isDeletePending,
                        onClick: deleteDocument,
                    }}
                    description={
                        str.concessions.documents.delete.confirmDescription
                    }
                    keywords={[]}
                    onOpenChangeAction={setDeleteOpen}
                    open={deleteOpen}
                    title={str.concessions.documents.delete.confirmTitle}
                />
            )}
        </>
    );
}
