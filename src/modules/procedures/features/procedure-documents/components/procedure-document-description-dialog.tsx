"use client";

import { useState } from "react";

import { useFormAction } from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { NkrDialog } from "@/components/dialogs/nkr-dialog";
import { NkrForm } from "@/components/forms/nkr-form";
import { NkrTextInput } from "@/components/forms/nkr-input";
import { Button } from "@/components/ui/button";
import { FieldSet } from "@/components/ui/field";
import { updateProcedureDocumentDescriptionAction } from "../application/update-procedure-document-description/update-procedure-document-description.action";
import { ProcedureDocumentDescriptionMaxLength } from "../domain/procedure-document";

export function ProcedureDocumentDescriptionDialog({
    open,
    onOpenChangeAction,
    procedureDocumentId,
    description,
}: {
    readonly open: boolean;
    readonly onOpenChangeAction: (open: boolean) => void;
    readonly procedureDocumentId: string;
    readonly description: string;
}) {
    const t = useTranslator();
    const [value, setValue] = useState(description);

    const { isPending, error, reset, formProps } = useFormAction({
        action: updateProcedureDocumentDescriptionAction,
        successMessage: str.procedures.documents.editDescription.updated,
        onSuccessAction: () => onOpenChangeAction(false),
        toInputAction: () => ({ procedureDocumentId, description: value }),
    });

    // Reopening after a cancelled edit should show the persisted description,
    // not whatever the operator typed and abandoned.
    const [wasOpen, setWasOpen] = useState(open);
    if (open !== wasOpen) {
        setWasOpen(open);
        if (open) {
            setValue(description);
            reset();
        }
    }

    return (
        <NkrDialog
            cancel={{ show: false }}
            className="sm:max-w-lg"
            confirm={{ show: false }}
            onOpenChangeAction={onOpenChangeAction}
            open={open}
            title={str.procedures.documents.editDescription.title}
        >
            <NkrForm className="grid gap-6" {...formProps}>
                <FieldSet disabled={isPending}>
                    <NkrTextInput
                        autoComplete="off"
                        characterLimit={ProcedureDocumentDescriptionMaxLength}
                        label={t(
                            str.procedures.documents.upload.documentDescription,
                        )}
                        name="description"
                        onChange={(event) => setValue(event.target.value)}
                        required
                        resultError={error}
                        showRequiredMark
                        value={value}
                    />
                </FieldSet>
                <div className="flex justify-end">
                    <Button color="blue" disabled={isPending} type="submit">
                        {t(str.procedures.documents.editDescription.submit)}
                    </Button>
                </div>
            </NkrForm>
        </NkrDialog>
    );
}
