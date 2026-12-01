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
import { changeNewsArticleVisibilityAction } from "../../application/change-news-article-visibility/change-news-article-visibility.action";
import { deleteNewsArticleAction } from "../../application/delete-news-article/delete-news-article.action";

export function NewsArticleActionsMenu({
    newsArticleId,
    isPublic,
    previewHref,
}: {
    readonly newsArticleId: string;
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
            const result = await changeNewsArticleVisibilityAction({
                id: newsArticleId,
                isPublic: nextIsPublic,
            });

            if (!result.isSuccess) {
                formValidationService.showToastError(result.error, t, true);
                return;
            }

            setVisibilityOpen(false);
            toast.success(t(str.news.changeVisibility.updated));
        });
    }

    function handleDelete() {
        startDeleteTransition(async () => {
            const result = await deleteNewsArticleAction({
                id: newsArticleId,
            });

            if (!result.isSuccess) {
                formValidationService.showToastError(result.error, t, true);
                return;
            }

            setDeleteOpen(false);
            toast.success(t(str.news.delete.deleted));
        });
    }

    return (
        <>
            <NkrDropdownMenu triggerLabel={str.news.list.actions}>
                {previewHref && (
                    <NkrDropdownMenuItem
                        label={str.news.list.preview}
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
                            ? str.news.changeVisibility.makePrivate
                            : str.news.changeVisibility.makePublic
                    }
                    onClick={() => setVisibilityOpen(true)}
                />
                <NkrDropdownMenuItem
                    label={str.news.delete.trigger}
                    onClick={() => setDeleteOpen(true)}
                    variant="destructive"
                />
            </NkrDropdownMenu>
            <NkrConfirmationDialog
                open={visibilityOpen}
                onOpenChangeAction={setVisibilityOpen}
                title={
                    nextIsPublic
                        ? str.news.changeVisibility.toPublicTitle
                        : str.news.changeVisibility.toPrivateTitle
                }
                description={
                    nextIsPublic
                        ? str.news.changeVisibility.toPublicDescription
                        : str.news.changeVisibility.toPrivateDescription
                }
                keywords={[]}
                cancel={{ disabled: isVisibilityPending }}
                confirm={{
                    labelKeyword: nextIsPublic
                        ? str.news.changeVisibility.makePublic
                        : str.news.changeVisibility.makePrivate,
                    disabled: isVisibilityPending,
                    onClick: handleChangeVisibility,
                }}
            />
            <NkrConfirmationDialog
                open={deleteOpen}
                onOpenChangeAction={setDeleteOpen}
                title={str.news.delete.confirmTitle}
                description={str.news.delete.confirmDescription}
                keywords={[]}
                cancel={{ disabled: isDeletePending }}
                confirm={{
                    labelKeyword: str.news.delete.trigger,
                    disabled: isDeletePending,
                    onClick: handleDelete,
                }}
            />
        </>
    );
}
