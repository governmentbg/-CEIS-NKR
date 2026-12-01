"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
    formValidationService,
    useFormAction,
    useUnsavedChangesGuard,
} from "@/building-blocks/application/forms";
import {
    type Keyword,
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
import { createDraftContentPageAction } from "../../application/create-draft-content-page/create-draft-content-page.action";
import { createPagePublicContentItemAction } from "../../application/create-page-public-content-item/create-page-public-content-item.action";
import type { CreatePagePublicContentItemFormInput } from "../../application/create-page-public-content-item/create-page-public-content-item.validation";
import { updatePagePublicContentItemAction } from "../../application/update-page-public-content-item/update-page-public-content-item.action";
import { PublicContentItemNameMaxLength } from "../../domain/public-content-item";
import {
    type PageBackedPublicContentItemType,
    PublicContentItemType,
} from "../../domain/public-content-item-type";
import type { PublicContentItemListItem } from "../../infrastructure/models";
import { RichTextEditor } from "./rich-text-editor/rich-text-editor";

const pageFormKeywordsByType: Record<
    PageBackedPublicContentItemType,
    {
        readonly created: Keyword;
        readonly draftCreationFailed: Keyword;
        readonly saved: Keyword;
    }
> = {
    [PublicContentItemType.Page]: {
        created: str.contentLibrary.createPage.created,
        draftCreationFailed: str.contentLibrary.createPage.draftCreationFailed,
        saved: str.contentLibrary.updatePage.saved,
    },
    [PublicContentItemType.ReferencePage]: {
        created: str.contentLibrary.createReferencePage.created,
        draftCreationFailed:
            str.contentLibrary.createReferencePage.draftCreationFailed,
        saved: str.contentLibrary.updateReferencePage.saved,
    },
};

type PageFormClientProps =
    | {
          readonly mode: "create";
          readonly type: PageBackedPublicContentItemType;
      }
    | {
          readonly mode: "edit";
          readonly type: PageBackedPublicContentItemType;
          readonly item: PublicContentItemListItem;
          readonly htmlContent: string;
      };

export function PageFormClient(props: PageFormClientProps) {
    const t = useTranslator();
    const router = useRouter();
    const [isDirty, setIsDirty] = useState(false);
    const [htmlContent, setHtmlContent] = useState(
        props.mode === "edit" ? props.htmlContent : "",
    );
    const [pageId, setPageId] = useState<string | null>(
        props.mode === "edit" ? props.item.pageId : null,
    );
    const [hasDraftCreationFailed, setHasDraftCreationFailed] = useState(false);
    const keywords = pageFormKeywordsByType[props.type];

    useEffect(() => {
        if (props.mode === "create") {
            createDraftContentPageAction().then((result) => {
                if (result.isSuccess) {
                    setPageId(result.value.pageId);
                } else {
                    setHasDraftCreationFailed(true);
                }
            });
        }
        // Created once when the create form mounts; irrelevant for edit mode,
        // where pageId already exists.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [props.mode]);

    const { isPending, error, formProps } =
        useFormAction<CreatePagePublicContentItemFormInput>({
            action:
                props.mode === "edit"
                    ? (input) =>
                          updatePagePublicContentItemAction({
                              ...input,
                              publicContentItemId: props.item.id,
                          })
                    : (input) =>
                          createPagePublicContentItemAction({
                              ...input,
                              type: props.type,
                          }),
            successMessage:
                props.mode === "edit" ? keywords.saved : keywords.created,
            onSuccessAction: () => setIsDirty(false),
        });

    const {
        isDialogOpen: showUnsavedChanges,
        guard: guardDiscard,
        confirmDiscard,
        keepEditing,
    } = useUnsavedChangesGuard({ isDirty });

    // Discards in-progress edits and returns to the list, matching the Cancel
    // flow's destination for both create and edit.
    function cancel() {
        setIsDirty(false);
        router.push("/admin/public-content");
    }

    const submitKeyword = getSubmitKeyword(props.mode, isPending);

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
                    defaultValue={props.mode === "edit" ? props.item.name : ""}
                    label={t(str.contentLibrary.publicContent.name)}
                    name="name"
                    placeholder={t(
                        str.contentLibrary.publicContent.namePlaceholder,
                    )}
                    characterLimit={PublicContentItemNameMaxLength}
                />
                <NkrCheckbox
                    defaultChecked={
                        props.mode === "edit" ? props.item.isPublic : false
                    }
                    label={t(str.contentLibrary.publicContent.isPublic)}
                    name="isPublic"
                />
                {props.mode === "create" && (
                    <input name="pageId" type="hidden" value={pageId ?? ""} />
                )}
                <input
                    name="htmlContent"
                    readOnly
                    type="hidden"
                    value={htmlContent}
                />
                <Field data-invalid={Boolean(htmlContentError) || undefined}>
                    <FieldLabel>
                        {t(str.contentLibrary.publicContent.content)}
                    </FieldLabel>
                    {pageId ? (
                        <RichTextEditor
                            content={htmlContent}
                            onChangeAction={(nextHtmlContent) => {
                                setHtmlContent(nextHtmlContent);
                                setIsDirty(true);
                            }}
                            pageId={pageId}
                        />
                    ) : null}
                    {hasDraftCreationFailed && (
                        <NkrMessage
                            description={keywords.draftCreationFailed}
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
                        disabled={isPending || !pageId}
                        type="submit"
                    >
                        {t(submitKeyword)}
                    </Button>
                    <Button
                        disabled={isPending}
                        emphasis="secondary"
                        onClick={() => guardDiscard(cancel)}
                        type="button"
                    >
                        {t(str.contentLibrary.publicContent.cancel)}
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

function getSubmitKeyword(mode: "create" | "edit", isPending: boolean) {
    if (mode === "edit") {
        return isPending
            ? str.contentLibrary.publicContent.updateSubmitting
            : str.contentLibrary.publicContent.updateSubmit;
    }

    return isPending
        ? str.contentLibrary.publicContent.createSubmitting
        : str.contentLibrary.publicContent.createSubmit;
}
