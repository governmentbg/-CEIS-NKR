"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
    formValidationService,
    useFormAction,
    useUnsavedChangesGuard,
} from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { NkrMessage } from "@/components/common/nkr-message";
import { NkrUnsavedChangesDialog } from "@/components/dialogs/nkr-unsaved-changes-dialog";
import { NkrCheckbox } from "@/components/forms/nkr-checkbox";
import { NkrForm } from "@/components/forms/nkr-form";
import { NkrTextInput } from "@/components/forms/nkr-input";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { completeNewsArticleDraftAction } from "../../application/complete-news-article-draft/complete-news-article-draft.action";
import type { CompleteNewsArticleDraftFormInput } from "../../application/complete-news-article-draft/complete-news-article-draft.validation";
import { createDraftNewsArticleAction } from "../../application/create-draft-news-article/create-draft-news-article.action";
import { updateNewsArticleAction } from "../../application/update-news-article/update-news-article.action";
import { NewsArticleTitleMaxLength } from "../../domain/news-article";
import { NewsArticleThumbnailUpload } from "./news-article-thumbnail-upload";
import { RichTextEditor } from "./rich-text-editor/rich-text-editor";

export function NewsArticleFormClient({
    newsArticleId,
    initialHtmlContent = "",
    initialIsPublic = false,
    initialThumbnailImageId = null,
    initialThumbnailImageUrl = null,
    initialTitle = "",
}: {
    readonly newsArticleId?: string;
    readonly initialHtmlContent?: string;
    readonly initialIsPublic?: boolean;
    readonly initialThumbnailImageId?: string | null;
    readonly initialThumbnailImageUrl?: string | null;
    readonly initialTitle?: string;
} = {}) {
    const t = useTranslator();
    const router = useRouter();
    const isEditMode = Boolean(newsArticleId);
    const [articleId, setArticleId] = useState<string | null>(
        newsArticleId ?? null,
    );
    const [hasDraftCreationFailed, setHasDraftCreationFailed] = useState(false);
    const [isDirty, setIsDirty] = useState(false);
    const [htmlContent, setHtmlContent] = useState(initialHtmlContent);
    const [thumbnailImageId, setThumbnailImageId] = useState<string | null>(
        initialThumbnailImageId,
    );

    useEffect(() => {
        if (newsArticleId) {
            return;
        }
        void createDraftNewsArticleAction()
            .then((result) => {
                if (result.isSuccess) {
                    setArticleId(result.value.newsArticleId);
                } else {
                    setHasDraftCreationFailed(true);
                }
            })
            .catch(() => {
                setHasDraftCreationFailed(true);
            });
    }, [newsArticleId]);

    const { isPending, error, formProps } =
        useFormAction<CompleteNewsArticleDraftFormInput>({
            action: (input) => {
                if (!articleId) {
                    throw new Error(
                        "articleId must be set before the form can submit",
                    );
                }
                return isEditMode
                    ? updateNewsArticleAction({
                          ...input,
                          id: articleId,
                          thumbnailImageId,
                      })
                    : completeNewsArticleDraftAction({
                          ...input,
                          id: articleId,
                          thumbnailImageId,
                      });
            },
            successMessage: isEditMode
                ? str.news.update.updated
                : str.news.create.created,
            onSuccessAction: () => {
                setIsDirty(false);
                router.push("/admin/news");
            },
        });

    const {
        isDialogOpen: showUnsavedChanges,
        guard: guardDiscard,
        confirmDiscard,
        keepEditing,
    } = useUnsavedChangesGuard({ isDirty });

    // Discards in-progress edits and returns to the list, matching the
    // Cancel flow's destination.
    function cancel() {
        setIsDirty(false);
        router.push("/admin/news");
    }

    const htmlContentError = formValidationService.getFieldValidationError(
        error,
        "htmlContent",
        t,
    );

    return (
        <>
            <NkrForm
                className="grid gap-4"
                onChange={() => setIsDirty(true)}
                {...formProps}
            >
                <NkrTextInput
                    defaultValue={initialTitle}
                    label={t(str.news.create.titleLabel)}
                    name="title"
                    placeholder={t(str.news.create.titlePlaceholder)}
                    characterLimit={NewsArticleTitleMaxLength}
                />
                <NkrCheckbox
                    defaultChecked={initialIsPublic}
                    label={t(str.news.create.isPublic)}
                    name="isPublic"
                />
                {articleId && (
                    <NewsArticleThumbnailUpload
                        articleId={articleId}
                        initialThumbnailImageUrl={initialThumbnailImageUrl}
                        onRemovedAction={() => {
                            setThumbnailImageId(null);
                            setIsDirty(true);
                        }}
                        onUploadedAction={(documentId) => {
                            setThumbnailImageId(documentId);
                            setIsDirty(true);
                        }}
                    />
                )}
                <input
                    name="htmlContent"
                    readOnly
                    type="hidden"
                    value={htmlContent}
                />
                <Field data-invalid={Boolean(htmlContentError) || undefined}>
                    <FieldLabel>{t(str.news.create.content)}</FieldLabel>
                    {articleId ? (
                        <RichTextEditor
                            articleId={articleId}
                            content={htmlContent}
                            onChangeAction={(nextHtmlContent) => {
                                setHtmlContent(nextHtmlContent);
                                setIsDirty(true);
                            }}
                        />
                    ) : null}
                    {hasDraftCreationFailed && (
                        <NkrMessage
                            description={str.news.create.draftCreationFailed}
                            variant="error"
                        />
                    )}
                    {htmlContentError && (
                        <FieldError>{htmlContentError}</FieldError>
                    )}
                </Field>
                <div className="flex flex-wrap gap-2">
                    <Button
                        className="justify-self-start"
                        color="orange"
                        disabled={isPending || !articleId}
                        type="submit"
                    >
                        {t(getSubmitKeyword(isEditMode, isPending))}
                    </Button>
                    <Button
                        disabled={isPending}
                        emphasis="secondary"
                        onClick={() => guardDiscard(cancel)}
                        type="button"
                    >
                        {t(str.news.create.cancel)}
                    </Button>
                </div>
            </NkrForm>
            <NkrUnsavedChangesDialog
                onDiscardAction={confirmDiscard}
                onKeepEditingAction={keepEditing}
                open={showUnsavedChanges}
            />
        </>
    );
}

function getSubmitKeyword(isEditMode: boolean, isPending: boolean) {
    if (isEditMode) {
        return isPending ? str.news.update.submitting : str.news.update.submit;
    }

    return isPending ? str.news.create.submitting : str.news.create.submit;
}
