"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
    useFormAction,
    useUnsavedChangesGuard,
} from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { NkrUnsavedChangesDialog } from "@/components/dialogs/nkr-unsaved-changes-dialog";
import { NkrCheckbox } from "@/components/forms/nkr-checkbox";
import { NkrForm } from "@/components/forms/nkr-form";
import { NkrTextInput } from "@/components/forms/nkr-input";
import { Button } from "@/components/ui/button";
import { createExternalLinkPublicContentItemAction } from "../../application/create-external-link-public-content-item/create-external-link-public-content-item.action";
import type { CreateExternalLinkPublicContentItemFormInput } from "../../application/create-external-link-public-content-item/create-external-link-public-content-item.validation";
import { updateExternalLinkPublicContentItemAction } from "../../application/update-external-link-public-content-item/update-external-link-public-content-item.action";
import { PublicContentItemNameMaxLength } from "../../domain/public-content-item";
import type { PublicContentItemListItem } from "../../infrastructure/models";

type ExternalLinkFormClientProps =
    | { readonly mode: "create" }
    | { readonly mode: "edit"; readonly item: PublicContentItemListItem };

export function ExternalLinkFormClient(props: ExternalLinkFormClientProps) {
    const t = useTranslator();
    const router = useRouter();
    const [isDirty, setIsDirty] = useState(false);

    const { isPending, formProps } =
        useFormAction<CreateExternalLinkPublicContentItemFormInput>({
            action:
                props.mode === "edit"
                    ? (input) =>
                          updateExternalLinkPublicContentItemAction({
                              ...input,
                              publicContentItemId: props.item.id,
                          })
                    : createExternalLinkPublicContentItemAction,
            successMessage:
                props.mode === "edit"
                    ? str.contentLibrary.updateExternalLink.saved
                    : str.contentLibrary.createExternalLink.created,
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

    return (
        <>
            <NkrForm
                className="grid max-w-lg gap-4"
                onChange={() => setIsDirty(true)}
                {...formProps}
            >
                <NkrTextInput
                    label={t(str.contentLibrary.publicContent.name)}
                    name="name"
                    defaultValue={props.mode === "edit" ? props.item.name : ""}
                    placeholder={t(
                        str.contentLibrary.publicContent.namePlaceholder,
                    )}
                    characterLimit={PublicContentItemNameMaxLength}
                />
                <NkrTextInput
                    label={t(str.contentLibrary.createExternalLink.url)}
                    name="externalUrl"
                    type="url"
                    defaultValue={
                        props.mode === "edit"
                            ? (props.item.externalUrl ?? "")
                            : ""
                    }
                    placeholder={t(
                        str.contentLibrary.createExternalLink.urlPlaceholder,
                    )}
                />
                <NkrCheckbox
                    label={t(str.contentLibrary.publicContent.isPublic)}
                    name="isPublic"
                    defaultChecked={
                        props.mode === "edit" ? props.item.isPublic : false
                    }
                />
                <div className="flex flex-wrap gap-2">
                    <Button
                        color="orange"
                        className="justify-self-start"
                        disabled={isPending}
                        type="submit"
                    >
                        {t(submitKeyword)}
                    </Button>
                    <Button
                        emphasis="secondary"
                        disabled={isPending}
                        onClick={() => guardDiscard(cancel)}
                        type="button"
                    >
                        {t(str.contentLibrary.publicContent.cancel)}
                    </Button>
                </div>
            </NkrForm>
            <NkrUnsavedChangesDialog
                open={showUnsavedChanges}
                onKeepEditingAction={keepEditing}
                onDiscardAction={confirmDiscard}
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
