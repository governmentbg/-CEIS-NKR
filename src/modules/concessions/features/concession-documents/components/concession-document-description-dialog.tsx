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
import { updateConcessionDocumentDescriptionAction } from "../application/update-concession-document-description/update-concession-document-description.action";
import { ConcessionDocumentDescriptionMaxLength } from "../domain/concession-document";

export function ConcessionDocumentDescriptionDialog({
    open,
    onOpenChangeAction,
    concessionDocumentId,
    description,
}: {
    readonly open: boolean;
    readonly onOpenChangeAction: (open: boolean) => void;
    readonly concessionDocumentId: string;
    readonly description: string;
}) {
    const t = useTranslator();
    const [value, setValue] = useState(description);

    const { isPending, error, reset, formProps } = useFormAction({
        action: updateConcessionDocumentDescriptionAction,
        successMessage: str.concessions.documents.editDescription.updated,
        onSuccessAction: () => onOpenChangeAction(false),
        toInputAction: () => ({ concessionDocumentId, description: value }),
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
            title={str.concessions.documents.editDescription.title}
        >
            <NkrForm className="grid gap-6" {...formProps}>
                <FieldSet disabled={isPending}>
                    <NkrTextInput
                        autoComplete="off"
                        characterLimit={ConcessionDocumentDescriptionMaxLength}
                        label={t(
                            str.concessions.documents.upload
                                .documentDescription,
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
                        {t(str.concessions.documents.editDescription.submit)}
                    </Button>
                </div>
            </NkrForm>
        </NkrDialog>
    );
}
