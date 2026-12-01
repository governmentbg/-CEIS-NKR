"use client";

import Link from "next/link";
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
import { deletePublicContentItemAction } from "../../application/delete-public-content-item/delete-public-content-item.action";
import { updatePublicContentItemVisibilityAction } from "../../application/update-public-content-item-visibility/update-public-content-item-visibility.action";

export function PublicContentItemActionsMenu({
    publicContentItemId,
    isPublic,
    previewHref,
}: {
    readonly publicContentItemId: string;
    readonly isPublic: boolean;
    readonly previewHref?: string;
}) {
    const t = useTranslator();
    const [isVisibilityPending, startVisibilityTransition] = useTransition();
    const [isDeletePending, startDeleteTransition] = useTransition();
    const [visibilityOpen, setVisibilityOpen] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const nextIsPublic = !isPublic;

    function handleChangeVisibility() {
        startVisibilityTransition(async () => {
            const result = await updatePublicContentItemVisibilityAction({
                publicContentItemId,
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
            toast.success(
                t(str.contentLibrary.changePublicContentItemVisibility.updated),
            );
        });
    }

    function handleDelete() {
        startDeleteTransition(async () => {
            const result = await deletePublicContentItemAction({
                publicContentItemId,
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
            toast.success(
                t(str.contentLibrary.deletePublicContentItem.deleted),
            );
        });
    }

    return (
        <>
            <NkrDropdownMenu
                triggerLabel={str.contentLibrary.publicContent.actions}
            >
                {previewHref && (
                    <NkrDropdownMenuItem
                        label={str.contentLibrary.publicContent.preview}
                        render={
                            <Link
                                href={previewHref}
                                rel="noopener noreferrer"
                                target="_blank"
                            />
                        }
                    />
                )}
                <NkrDropdownMenuItem
                    label={
                        isPublic
                            ? str.contentLibrary.publicContent.makePrivate
                            : str.contentLibrary.publicContent.makePublic
                    }
                    onClick={() => setVisibilityOpen(true)}
                />
                <NkrDropdownMenuItem
                    label={str.contentLibrary.publicContent.delete}
                    onClick={() => setDeleteOpen(true)}
                    variant="destructive"
                />
            </NkrDropdownMenu>
            <NkrConfirmationDialog
                open={visibilityOpen}
                onOpenChangeAction={setVisibilityOpen}
                title={
                    nextIsPublic
                        ? str.contentLibrary.changePublicContentItemVisibility
                              .toPublicTitle
                        : str.contentLibrary.changePublicContentItemVisibility
                              .toPrivateTitle
                }
                description={
                    nextIsPublic
                        ? str.contentLibrary.changePublicContentItemVisibility
                              .toPublicDescription
                        : str.contentLibrary.changePublicContentItemVisibility
                              .toPrivateDescription
                }
                keywords={[]}
                cancel={{ disabled: isVisibilityPending }}
                confirm={{
                    labelKeyword: nextIsPublic
                        ? str.contentLibrary.publicContent.makePublic
                        : str.contentLibrary.publicContent.makePrivate,
                    disabled: isVisibilityPending,
                    onClick: handleChangeVisibility,
                }}
            />
            <NkrConfirmationDialog
                open={deleteOpen}
                onOpenChangeAction={setDeleteOpen}
                title={str.contentLibrary.deletePublicContentItem.confirmTitle}
                description={
                    str.contentLibrary.deletePublicContentItem
                        .confirmDescription
                }
                keywords={[]}
                cancel={{ disabled: isDeletePending }}
                confirm={{
                    labelKeyword: str.contentLibrary.publicContent.delete,
                    disabled: isDeletePending,
                    onClick: handleDelete,
                }}
            />
        </>
    );
}
