"use client";

import { useRouter } from "next/navigation";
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
import { createPreliminaryControlAction } from "../application/create-preliminary-control/create-preliminary-control.action";
import type { CreatePreliminaryControlFormInput } from "../application/create-preliminary-control/create-preliminary-control.validation";
import { preliminaryControlPath } from "../application/preliminary-control-paths";
import { ProcedureBatchPreliminaryControlNameMaxLength } from "../domain/procedure-batch-preliminary-control";

export function CreatePreliminaryControlDialog() {
    const t = useTranslator();
    const router = useRouter();
    const formRef = useRef<HTMLFormElement>(null);
    const [open, setOpen] = useState(false);

    const { isPending, reset, formProps } = useFormAction<
        CreatePreliminaryControlFormInput,
        { readonly controlId: string }
    >({
        action: createPreliminaryControlAction,
        successMessage: str.preliminaryControl.create.created,
        onSuccessAction: ({ controlId }) => {
            handleOpenChange(false);
            router.push(`${preliminaryControlPath(controlId)}/opinion`);
        },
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
                {t(str.preliminaryControl.create.open)}
            </Button>
            <NkrDialog
                cancel={{
                    labelKeyword: str.preliminaryControl.create.close,
                    disabled: isPending,
                }}
                confirm={{
                    disabled: isPending,
                    labelKeyword: isPending
                        ? str.preliminaryControl.create.submitting
                        : str.preliminaryControl.create.submit,
                    onClick: () => formRef.current?.requestSubmit(),
                }}
                onOpenChangeAction={handleOpenChange}
                open={open}
                title={str.preliminaryControl.create.title}
            >
                <NkrForm className="grid gap-4" ref={formRef} {...formProps}>
                    <NkrTextInput
                        label={t(str.preliminaryControl.create.name)}
                        name="name"
                        placeholder={t(
                            str.preliminaryControl.create.namePlaceholder,
                        )}
                        required
                        characterLimit={
                            ProcedureBatchPreliminaryControlNameMaxLength
                        }
                    />
                </NkrForm>
            </NkrDialog>
        </>
    );
}
