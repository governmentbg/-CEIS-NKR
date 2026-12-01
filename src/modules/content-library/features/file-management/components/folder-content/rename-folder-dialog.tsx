"use client";

import { useRef, useState } from "react";
import { useFormAction } from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { NkrDialog } from "@/components/dialogs/nkr-dialog";
import { NkrForm } from "@/components/forms/nkr-form";
import { NkrTextInput } from "@/components/forms/nkr-input";
import { renameFolderAction } from "../../application/rename-folder/rename-folder.action";
import { FolderNameMaxLength } from "../../domain/folder";

export function RenameFolderDialog({
    concedentOrganizationId,
    folderId,
    folderName,
    open,
    onOpenChangeAction,
}: {
    readonly concedentOrganizationId: string | null;
    readonly folderId: string;
    readonly folderName: string;
    readonly open: boolean;
    readonly onOpenChangeAction: (open: boolean) => void;
}) {
    const t = useTranslator();
    const formRef = useRef<HTMLFormElement>(null);
    const [name, setName] = useState(folderName);

    const { isPending, reset, formProps } = useFormAction<{ name: string }>({
        action: (input) =>
            renameFolderAction({
                concedentOrganizationId,
                folderId,
                name: input.name,
            }),
        successMessage: str.contentLibrary.renameFolder.renamed,
        onSuccessAction: () => onOpenChangeAction(false),
    });

    const [wasOpen, setWasOpen] = useState(open);
    if (open !== wasOpen) {
        setWasOpen(open);
        if (open) {
            setName(folderName);
            reset();
        }
    }

    return (
        <NkrDialog
            cancel={{ disabled: isPending }}
            confirm={{
                disabled: isPending,
                labelKeyword: isPending
                    ? str.contentLibrary.renameFolder.submitting
                    : str.contentLibrary.renameFolder.submit,
                onClick: () => formRef.current?.requestSubmit(),
            }}
            onOpenChangeAction={onOpenChangeAction}
            open={open}
            title={str.contentLibrary.renameFolder.title}
        >
            <NkrForm className="grid gap-4" ref={formRef} {...formProps}>
                <NkrTextInput
                    label={t(str.contentLibrary.renameFolder.name)}
                    name="name"
                    placeholder={t(
                        str.contentLibrary.renameFolder.namePlaceholder,
                    )}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    characterLimit={FolderNameMaxLength}
                />
            </NkrForm>
        </NkrDialog>
    );
}
