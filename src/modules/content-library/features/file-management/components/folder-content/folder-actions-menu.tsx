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
} from "@/components/common/nkr-dropdown-menu";
import { NkrConfirmationDialog } from "@/components/dialogs/nkr-confirmation-dialog";
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import { changeFolderVisibilityAction } from "../../application/change-folder-visibility/change-folder-visibility.action";
import { deleteFolderAction } from "../../application/delete-folder/delete-folder.action";
import type { FolderDeletePreview } from "../../application/get-folder-delete-preview/get-folder-delete-preview";
import { getFolderDeletePreviewAction } from "../../application/get-folder-delete-preview/get-folder-delete-preview.action";
import { ManageFolderAccessDialog } from "./manage-folder-access-dialog";
import { RenameFolderDialog } from "./rename-folder-dialog";

export function FolderActionsMenu({
    canManage,
    canManageAccess,
    concedentOrganizationId,
    currentAccessOrganizationIds,
    folderId,
    folderName,
    isPublic,
    isReferencedByPublicContent,
    isSystemFolder,
    organizationOptions,
    parentAccessOrganizationIds,
}: {
    readonly canManage: boolean;
    readonly canManageAccess: boolean;
    readonly concedentOrganizationId: string | null;
    readonly currentAccessOrganizationIds: readonly string[];
    readonly folderId: string;
    readonly folderName: string;
    readonly isPublic: boolean;
    readonly isReferencedByPublicContent: boolean;
    readonly isSystemFolder: boolean;
    readonly organizationOptions: readonly {
        readonly organizationId: string;
        readonly organizationName: string;
    }[];
    readonly parentAccessOrganizationIds: readonly string[];
}) {
    const t = useTranslator();
    const [renameOpen, setRenameOpen] = useState(false);
    const [visibilityOpen, setVisibilityOpen] = useState(false);
    const [manageAccessOpen, setManageAccessOpen] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [deletePreview, setDeletePreview] =
        useState<FolderDeletePreview | null>(null);
    const [isUpdatingVisibility, startVisibilityUpdate] = useTransition();
    const [isDeletePending, startDeleteTransition] = useTransition();
    const [isCheckingDelete, startDeleteCheckTransition] = useTransition();
    const nextIsPublic = !isPublic;

    function handleDownload() {
        const url = new URL(
            `/file-management/folders/${folderId}/download`,
            window.location.origin,
        );
        if (concedentOrganizationId) {
            url.searchParams.set(
                "concedentOrganizationId",
                concedentOrganizationId,
            );
        }
        void downloadFileFromUrl(url.toString());
    }

    function handleChangeVisibility() {
        startVisibilityUpdate(async () => {
            const result = await changeFolderVisibilityAction({
                concedentOrganizationId,
                folderId,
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

    function handleOpenDelete() {
        startDeleteCheckTransition(async () => {
            const result = await getFolderDeletePreviewAction({
                concedentOrganizationId,
                folderId,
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

            if (result.value.isReferencedByPublicContent) {
                toast.error(
                    t(
                        str.contentLibrary.errors
                            .itemOrContentsReferencedByPublicContent,
                    ),
                );
                return;
            }

            setDeletePreview(result.value);
            setDeleteOpen(true);
        });
    }

    function handleDelete() {
        startDeleteTransition(async () => {
            const result = await deleteFolderAction({
                concedentOrganizationId,
                folderId,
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
            toast.success(t(str.contentLibrary.deleteFolder.deleted));
        });
    }

    const hasDeletePreviewContents =
        deletePreview !== null &&
        (deletePreview.folderCount > 0 || deletePreview.fileCount > 0);

    return (
        <>
            <NkrDropdownMenu
                triggerLabel={str.contentLibrary.folderContent.actions}
            >
                <NkrDropdownMenuItem
                    label={str.contentLibrary.downloadFolder.download}
                    onClick={handleDownload}
                />
                {!isSystemFolder && (
                    <NkrDropdownMenuItem
                        label={str.contentLibrary.folderContent.rename}
                        onClick={() => setRenameOpen(true)}
                    />
                )}
                {canManage && !isSystemFolder && (
                    <NkrDropdownMenuItem
                        label={
                            isPublic
                                ? str.contentLibrary.changeVisibility
                                      .folderMakePrivate
                                : str.contentLibrary.changeVisibility
                                      .folderMakePublic
                        }
                        onClick={() => setVisibilityOpen(true)}
                    />
                )}
                {canManageAccess && !isSystemFolder && (
                    <NkrDropdownMenuItem
                        label={str.contentLibrary.folderAccess.manageAccess}
                        onClick={() => setManageAccessOpen(true)}
                    />
                )}
                {canManage &&
                    !isSystemFolder &&
                    isReferencedByPublicContent && (
                        <TooltipProvider>
                            <Tooltip>
                                <TooltipTrigger render={<div />} tabIndex={0}>
                                    <NkrDropdownMenuItem
                                        disabled
                                        label={
                                            str.contentLibrary.folderContent
                                                .delete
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
                {canManage &&
                    !isSystemFolder &&
                    !isReferencedByPublicContent && (
                        <NkrDropdownMenuItem
                            disabled={isCheckingDelete}
                            label={str.contentLibrary.folderContent.delete}
                            onClick={handleOpenDelete}
                            variant="destructive"
                        />
                    )}
            </NkrDropdownMenu>
            <RenameFolderDialog
                concedentOrganizationId={concedentOrganizationId}
                folderId={folderId}
                folderName={folderName}
                open={renameOpen}
                onOpenChangeAction={setRenameOpen}
            />
            {canManage && (
                <NkrConfirmationDialog
                    open={visibilityOpen}
                    onOpenChangeAction={setVisibilityOpen}
                    title={
                        nextIsPublic
                            ? str.contentLibrary.changeVisibility
                                  .folderToPublicTitle
                            : str.contentLibrary.changeVisibility
                                  .folderToPrivateTitle
                    }
                    description={
                        nextIsPublic
                            ? str.contentLibrary.changeVisibility
                                  .folderToPublicDescription
                            : str.contentLibrary.changeVisibility
                                  .folderToPrivateDescription
                    }
                    keywords={[]}
                    cancel={{ disabled: isUpdatingVisibility }}
                    confirm={{
                        labelKeyword: nextIsPublic
                            ? str.contentLibrary.changeVisibility
                                  .folderMakePublic
                            : str.contentLibrary.changeVisibility
                                  .folderMakePrivate,
                        disabled: isUpdatingVisibility,
                        onClick: handleChangeVisibility,
                    }}
                />
            )}
            {canManageAccess && (
                <ManageFolderAccessDialog
                    currentAccessOrganizationIds={currentAccessOrganizationIds}
                    folderId={folderId}
                    onOpenChangeAction={setManageAccessOpen}
                    open={manageAccessOpen}
                    organizationOptions={organizationOptions}
                    parentAccessOrganizationIds={parentAccessOrganizationIds}
                />
            )}
            {canManage && (
                <NkrConfirmationDialog
                    open={deleteOpen}
                    onOpenChangeAction={setDeleteOpen}
                    title={str.contentLibrary.deleteFolder.confirmTitle}
                    description={
                        hasDeletePreviewContents
                            ? str.contentLibrary.deleteFolder
                                  .confirmDescriptionWithContents
                            : str.contentLibrary.deleteFolder.confirmDescription
                    }
                    descriptionValues={
                        deletePreview
                            ? {
                                  folderCount: deletePreview.folderCount,
                                  fileCount: deletePreview.fileCount,
                              }
                            : undefined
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
