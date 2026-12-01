"use client";

import { useRef, useState } from "react";
import { useFormAction } from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { splitFileName } from "@/building-blocks/domain/file-name";
import { NkrDialog } from "@/components/dialogs/nkr-dialog";
import { NkrForm } from "@/components/forms/nkr-form";
import { NkrTextInput } from "@/components/forms/nkr-input";
import { renameFileEntryAction } from "../../application/rename-file-entry/rename-file-entry.action";

export function RenameFileDialog({
    concedentOrganizationId,
    fileEntryId,
    fileName,
    open,
    onOpenChangeAction,
}: {
    readonly concedentOrganizationId: string | null;
    readonly fileEntryId: string;
    readonly fileName: string;
    readonly open: boolean;
    readonly onOpenChangeAction: (open: boolean) => void;
}) {
    const t = useTranslator();
    const formRef = useRef<HTMLFormElement>(null);
    const { baseName: initialBaseName, extension } = splitFileName(fileName);
    const [baseName, setBaseName] = useState(initialBaseName);

    const { isPending, reset, formProps } = useFormAction<{ name: string }>({
        action: (input) =>
            renameFileEntryAction({
                concedentOrganizationId,
                fileEntryId,
                name: input.name,
            }),
        successMessage: str.contentLibrary.renameFile.renamed,
        onSuccessAction: () => onOpenChangeAction(false),
    });

    const [wasOpen, setWasOpen] = useState(open);
    if (open !== wasOpen) {
        setWasOpen(open);
        if (open) {
            setBaseName(splitFileName(fileName).baseName);
            reset();
        }
    }

    return (
        <NkrDialog
            cancel={{ disabled: isPending }}
            confirm={{
                disabled: isPending,
                labelKeyword: isPending
                    ? str.contentLibrary.renameFile.submitting
                    : str.contentLibrary.renameFile.submit,
                onClick: () => formRef.current?.requestSubmit(),
            }}
            onOpenChangeAction={onOpenChangeAction}
            open={open}
            title={str.contentLibrary.renameFile.title}
        >
            <NkrForm className="grid gap-4" ref={formRef} {...formProps}>
                <NkrTextInput
                    label={t(str.contentLibrary.renameFile.name)}
                    name="name"
                    placeholder={t(
                        str.contentLibrary.renameFile.namePlaceholder,
                    )}
                    value={baseName}
                    onChange={(event) => setBaseName(event.target.value)}
                    endAddon={extension ? `.${extension}` : undefined}
                />
            </NkrForm>
        </NkrDialog>
    );
}
