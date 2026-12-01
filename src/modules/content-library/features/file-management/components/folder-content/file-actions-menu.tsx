"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { formValidationService } from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import {
    NkrDropdownMenu,
    NkrDropdownMenuItem,
} from "@/components/common/nkr-dropdown-menu";
import { NkrConfirmationDialog } from "@/components/dialogs/nkr-confirmation-dialog";
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import { changeFileVisibilityAction } from "../../application/change-file-visibility/change-file-visibility.action";
import { deleteFileEntryAction } from "../../application/delete-file-entry/delete-file-entry.action";
import { RenameFileDialog } from "./rename-file-dialog";
import { useDownloadFile } from "./use-download-file";

export function FileActionsMenu({
    canManage,
    concedentOrganizationId,
    fileEntryId,
    fileName,
    isParentFolderPublic,
    isPublic,
    isReferencedByPublicContent,
}: {
    readonly canManage: boolean;
    readonly concedentOrganizationId: string | null;
    readonly fileEntryId: string;
    readonly fileName: string;
    readonly isParentFolderPublic: boolean;
    readonly isPublic: boolean;
    readonly isReferencedByPublicContent: boolean;
}) {
    const t = useTranslator();
    const { isPending: isDownloadPending, download: handleDownload } =
        useDownloadFile({ concedentOrganizationId, fileEntryId });
    const [isVisibilityPending, startVisibilityTransition] = useTransition();
    const [isDeletePending, startDeleteTransition] = useTransition();
    const [renameOpen, setRenameOpen] = useState(false);
    const [visibilityOpen, setVisibilityOpen] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const nextIsPublic = !isPublic;

    function handleChangeVisibility() {
        startVisibilityTransition(async () => {
            const result = await changeFileVisibilityAction({
                concedentOrganizationId,
                fileEntryId,
                isPublic: nextIsPublic,
            });

            if (!result.isSuccess) {
                toast.error(
                    formValidationService.translateErrorMessageKeyword(
                        result.error.messageKeyword,
                        t,
                    ),
                );
                return;
            }

            setVisibilityOpen(false);
            toast.success(t(str.contentLibrary.changeVisibility.updated));
        });
    }

    function handleDelete() {
        startDeleteTransition(async () => {
            const result = await deleteFileEntryAction({
                concedentOrganizationId,
                fileEntryId,
            });

            if (!result.isSuccess) {
                toast.error(
                    formValidationService.translateErrorMessageKeyword(
                        result.error.messageKeyword,
                        t,
                    ),
                );
                return;
            }

            setDeleteOpen(false);
            toast.success(t(str.contentLibrary.deleteFile.deleted));
        });
    }

    const canMakePublic = !isPublic && isParentFolderPublic;
    const canMakePrivate = isPublic;

    return (
        <>
            <NkrDropdownMenu
                triggerLabel={str.contentLibrary.folderContent.actions}
            >
                <NkrDropdownMenuItem
                    disabled={isDownloadPending}
                    label={str.contentLibrary.downloadFile.download}
                    onClick={handleDownload}
                />
                <NkrDropdownMenuItem
                    label={str.contentLibrary.folderContent.rename}
                    onClick={() => setRenameOpen(true)}
                />
                {canManage && (canMakePublic || canMakePrivate) && (
                    <NkrDropdownMenuItem
                        label={
                            isPublic
                                ? str.contentLibrary.changeVisibility
                                      .fileMakePrivate
                                : str.contentLibrary.changeVisibility
                                      .fileMakePublic
                        }
                        onClick={() => setVisibilityOpen(true)}
                    />
                )}
                {canManage && isReferencedByPublicContent && (
                    <TooltipProvider>
                        <Tooltip>
                            <TooltipTrigger render={<div />} tabIndex={0}>
                                <NkrDropdownMenuItem
                                    disabled
                                    label={
                                        str.contentLibrary.folderContent.delete
                                    }
                                    variant="destructive"
                                />
                            </TooltipTrigger>
                            <TooltipContent>
                                {t(
                                    str.contentLibrary.errors
                                        .referencedByPublicContent,
                                )}
                            </TooltipContent>
                        </Tooltip>
                    </TooltipProvider>
                )}
                {canManage && !isReferencedByPublicContent && (
                    <NkrDropdownMenuItem
                        label={str.contentLibrary.folderContent.delete}
                        onClick={() => setDeleteOpen(true)}
                        variant="destructive"
                    />
                )}
            </NkrDropdownMenu>
            <RenameFileDialog
                concedentOrganizationId={concedentOrganizationId}
                fileEntryId={fileEntryId}
                fileName={fileName}
                open={renameOpen}
                onOpenChangeAction={setRenameOpen}
            />
            {canManage && (canMakePublic || canMakePrivate) && (
                <NkrConfirmationDialog
                    open={visibilityOpen}
                    onOpenChangeAction={setVisibilityOpen}
                    title={
                        nextIsPublic
                            ? str.contentLibrary.changeVisibility
                                  .fileToPublicTitle
                            : str.contentLibrary.changeVisibility
                                  .fileToPrivateTitle
                    }
                    description={
                        nextIsPublic
                            ? str.contentLibrary.changeVisibility
                                  .fileToPublicDescription
                            : str.contentLibrary.changeVisibility
                                  .fileToPrivateDescription
                    }
                    keywords={[]}
                    cancel={{ disabled: isVisibilityPending }}
                    confirm={{
                        labelKeyword: nextIsPublic
                            ? str.contentLibrary.changeVisibility.fileMakePublic
                            : str.contentLibrary.changeVisibility
                                  .fileMakePrivate,
                        disabled: isVisibilityPending,
                        onClick: handleChangeVisibility,
                    }}
                />
            )}
            {canManage && (
                <NkrConfirmationDialog
                    open={deleteOpen}
                    onOpenChangeAction={setDeleteOpen}
                    title={str.contentLibrary.deleteFile.confirmTitle}
                    description={
                        str.contentLibrary.deleteFile.confirmDescription
                    }
                    keywords={[]}
                    cancel={{ disabled: isDeletePending }}
                    confirm={{
                        labelKeyword: str.contentLibrary.folderContent.delete,
                        disabled: isDeletePending,
                        onClick: handleDelete,
                    }}
                />
            )}
        </>
    );
}
