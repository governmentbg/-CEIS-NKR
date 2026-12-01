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
import { NkrSelect, type NkrSelectOption } from "@/components/forms/nkr-select";
import { Button } from "@/components/ui/button";
import { createConcedentAction } from "../application/create-concedent/create-concedent.action";
import type { CreateConcedentFormInput } from "../application/create-concedent/create-concedent.validation";
import { ConcedentNameMaxLength } from "../domain/concedent";

export function CreateConcedentDialog({
    concedentTypes,
}: {
    readonly concedentTypes: readonly NkrSelectOption[];
}) {
    const t = useTranslator();
    const formRef = useRef<HTMLFormElement>(null);
    const [open, setOpen] = useState(false);

    const { isPending, reset, formProps } =
        useFormAction<CreateConcedentFormInput>({
            action: createConcedentAction,
            successMessage: str.core.concedents.create.created,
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
                {t(str.core.concedents.create.open)}
            </Button>
            <NkrDialog
                cancel={{
                    labelKeyword: str.core.concedents.create.close,
                    disabled: isPending,
                }}
                confirm={{
                    disabled: isPending,
                    labelKeyword: isPending
                        ? str.core.concedents.create.submitting
                        : str.core.concedents.create.submit,
                    onClick: () => formRef.current?.requestSubmit(),
                }}
                onOpenChangeAction={handleOpenChange}
                open={open}
                title={str.core.concedents.create.title}
            >
                <NkrForm className="grid gap-4" ref={formRef} {...formProps}>
                    <NkrSelect
                        label={t(str.core.concedents.create.concedentType)}
                        name="concedentType"
                        options={concedentTypes}
                        placeholder={t(
                            str.core.concedents.create.selectConcedentType,
                        )}
                    />
                    <NkrTextInput
                        label={t(str.core.concedents.create.organizationName)}
                        name="organizationName"
                        placeholder={t(
                            str.core.concedents.create
                                .organizationNamePlaceholder,
                        )}
                        characterLimit={ConcedentNameMaxLength}
                    />
                    <NkrTextInput
                        label={t(str.core.concedents.create.concedentName)}
                        name="concedentName"
                        placeholder={t(
                            str.core.concedents.create.concedentNamePlaceholder,
                        )}
                        characterLimit={ConcedentNameMaxLength}
                    />
                    <NkrTextInput
                        label={t(str.core.concedents.create.invitationEmail)}
                        name="invitationEmail"
                        placeholder={t(
                            str.core.concedents.create
                                .invitationEmailPlaceholder,
                        )}
                        type="email"
                    />
                </NkrForm>
            </NkrDialog>
        </>
    );
}
