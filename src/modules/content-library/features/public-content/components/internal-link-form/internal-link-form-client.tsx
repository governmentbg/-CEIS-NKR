"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import {
    formValidationService,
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
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import type { FolderTreeNode } from "../../../file-management";
import { createInternalLinkPublicContentItemAction } from "../../application/create-internal-link-public-content-item/create-internal-link-public-content-item.action";
import type { CreateInternalLinkPublicContentItemFormInput } from "../../application/create-internal-link-public-content-item/create-internal-link-public-content-item.validation";
import { updateInternalLinkPublicContentItemAction } from "../../application/update-internal-link-public-content-item/update-internal-link-public-content-item.action";
import { PublicContentItemNameMaxLength } from "../../domain/public-content-item";
import { PublicContentItemType } from "../../domain/public-content-item-type";
import type { PublicContentItemListItem } from "../../infrastructure/models";
import {
    type FolderFileSelection,
    FolderFileTreePicker,
} from "./folder-file-tree-picker";

type InternalLinkFormClientProps =
    | { readonly mode: "create"; readonly folders: readonly FolderTreeNode[] }
    | {
          readonly mode: "edit";
          readonly item: PublicContentItemListItem;
          readonly folders: readonly FolderTreeNode[];
      };

export function InternalLinkFormClient(props: InternalLinkFormClientProps) {
    const t = useTranslator();
    const router = useRouter();
    const [isDirty, setIsDirty] = useState(false);
    const initialSelection =
        props.mode === "edit" ? toSelection(props.item) : null;
    const [selection, setSelection] = useState<FolderFileSelection | null>(
        initialSelection,
    );

    const { isPending, error, formProps } =
        useFormAction<CreateInternalLinkPublicContentItemFormInput>({
            action:
                props.mode === "edit"
                    ? (input) =>
                          updateInternalLinkPublicContentItemAction({
                              ...input,
                              publicContentItemId: props.item.id,
                          })
                    : createInternalLinkPublicContentItemAction,
            successMessage:
                props.mode === "edit"
                    ? str.contentLibrary.updateInternalLink.saved
                    : str.contentLibrary.createInternalLink.created,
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

    function selectTarget(nextSelection: FolderFileSelection) {
        setSelection(nextSelection);
        setIsDirty(true);
    }

    const submitKeyword = getSubmitKeyword(props.mode, isPending);

    const targetError = formValidationService.getFieldValidationError(
        error,
        "targetId",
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
                    label={t(str.contentLibrary.publicContent.name)}
                    name="name"
                    defaultValue={props.mode === "edit" ? props.item.name : ""}
                    placeholder={t(
                        str.contentLibrary.publicContent.namePlaceholder,
                    )}
                    characterLimit={PublicContentItemNameMaxLength}
                />
                <NkrCheckbox
                    label={t(str.contentLibrary.publicContent.isPublic)}
                    name="isPublic"
                    defaultChecked={
                        props.mode === "edit" ? props.item.isPublic : false
                    }
                />
                <input
                    type="hidden"
                    name="targetType"
                    value={selection?.targetType ?? ""}
                />
                <input
                    type="hidden"
                    name="targetId"
                    value={selection?.targetId ?? ""}
                />
                <Field data-invalid={Boolean(targetError) || undefined}>
                    <FieldLabel>
                        {t(str.contentLibrary.createInternalLink.selectTarget)}
                    </FieldLabel>
                    <FolderFileTreePicker
                        folders={props.folders}
                        selected={selection}
                        initialSelected={initialSelection}
                        onSelectAction={selectTarget}
                    />
                    {targetError && <FieldError>{targetError}</FieldError>}
                </Field>
                <div className="flex flex-wrap gap-2">
                    <Button
                        color="orange"
                        className="justify-self-start"
                        disabled={isPending || !selection}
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

function toSelection(
    item: PublicContentItemListItem,
): FolderFileSelection | null {
    if (
        item.type === PublicContentItemType.InternalFolderLink &&
        item.folderId
    ) {
        return { targetType: "folder", targetId: item.folderId };
    }
    if (
        item.type === PublicContentItemType.InternalFileLink &&
        item.fileEntryId
    ) {
        return { targetType: "file", targetId: item.fileEntryId };
    }
    return null;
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
