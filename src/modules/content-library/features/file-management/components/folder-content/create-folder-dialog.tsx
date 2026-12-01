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
import { Button } from "@/components/ui/button";
import { createFolderAction } from "../../application/create-folder/create-folder.action";
import { FolderNameMaxLength } from "../../domain/folder";

export function CreateFolderDialog({
    concedentOrganizationId,
    parentFolderId,
}: {
    readonly concedentOrganizationId: string | null;
    readonly parentFolderId: string | null;
}) {
    const t = useTranslator();
    const formRef = useRef<HTMLFormElement>(null);
    const [open, setOpen] = useState(false);

    const { isPending, reset, formProps } = useFormAction<{ name: string }>({
        action: (input) =>
            createFolderAction({
                concedentOrganizationId,
                name: input.name,
                parentFolderId,
            }),
        successMessage: str.contentLibrary.createFolder.created,
        onSuccessAction: () => handleOpenChange(false),
    });

    function handleOpenChange(next: boolean) {
        setOpen(next);
        if (!next) {
            reset();
            formRef.current?.reset();
        }
    }

    return (
        <>
            <Button color="orange" onClick={() => setOpen(true)}>
                {t(str.contentLibrary.createFolder.open)}
            </Button>
            <NkrDialog
                cancel={{
                    labelKeyword: str.contentLibrary.createFolder.close,
                    disabled: isPending,
                }}
                confirm={{
                    disabled: isPending,
                    labelKeyword: isPending
                        ? str.contentLibrary.createFolder.submitting
                        : str.contentLibrary.createFolder.submit,
                    onClick: () => formRef.current?.requestSubmit(),
                }}
                onOpenChangeAction={handleOpenChange}
                open={open}
                title={str.contentLibrary.createFolder.title}
            >
                <NkrForm className="grid gap-4" ref={formRef} {...formProps}>
                    <NkrTextInput
                        label={t(str.contentLibrary.createFolder.name)}
                        name="name"
                        placeholder={t(
                            str.contentLibrary.createFolder.namePlaceholder,
                        )}
                        characterLimit={FolderNameMaxLength}
                    />
                </NkrForm>
            </NkrDialog>
        </>
    );
}
