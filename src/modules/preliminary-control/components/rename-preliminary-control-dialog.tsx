"use client";

import { useRef } from "react";
import { useFormAction } from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { NkrDialog } from "@/components/dialogs/nkr-dialog";
import { NkrForm } from "@/components/forms/nkr-form";
import { NkrTextInput } from "@/components/forms/nkr-input";
import { renamePreliminaryControlAction } from "../application/rename-preliminary-control/rename-preliminary-control.action";
import type { RenamePreliminaryControlFormInput } from "../application/rename-preliminary-control/rename-preliminary-control.validation";
import { ProcedureBatchPreliminaryControlNameMaxLength } from "../domain/procedure-batch-preliminary-control";

export function RenamePreliminaryControlDialog({
    controlId,
    name,
    open,
    onOpenChangeAction,
}: {
    readonly controlId: string;
    readonly name: string;
    readonly open: boolean;
    readonly onOpenChangeAction: (open: boolean) => void;
}) {
    const t = useTranslator();
    const formRef = useRef<HTMLFormElement>(null);

    const { isPending, reset, formProps } =
        useFormAction<RenamePreliminaryControlFormInput>({
            action: (input) =>
                renamePreliminaryControlAction({ ...input, controlId }),
            successMessage: str.preliminaryControl.rename.renamed,
            onSuccessAction: () => handleOpenChange(false),
        });

    function handleOpenChange(next: boolean) {
        onOpenChangeAction(next);
        if (!next) {
            reset();
        }
    }

    return (
        <NkrDialog
            cancel={{
                labelKeyword: str.preliminaryControl.rename.close,
                disabled: isPending,
            }}
            confirm={{
                disabled: isPending,
                labelKeyword: isPending
                    ? str.preliminaryControl.rename.submitting
                    : str.preliminaryControl.rename.submit,
                onClick: () => formRef.current?.requestSubmit(),
            }}
            onOpenChangeAction={handleOpenChange}
            open={open}
            title={str.preliminaryControl.rename.title}
        >
            <NkrForm className="grid gap-4" ref={formRef} {...formProps}>
                <NkrTextInput
                    defaultValue={name}
                    key={name}
                    label={t(str.preliminaryControl.rename.name)}
                    name="name"
                    placeholder={t(
                        str.preliminaryControl.rename.namePlaceholder,
                    )}
                    required
                    characterLimit={
                        ProcedureBatchPreliminaryControlNameMaxLength
                    }
                />
            </NkrForm>
        </NkrDialog>
    );
}
