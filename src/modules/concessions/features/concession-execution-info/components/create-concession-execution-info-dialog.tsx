"use client";

import { IconPlus } from "@tabler/icons-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { useFormAction } from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import {
    AwaitingEnrichmentLockTooltip,
    useAwaitingEnrichmentLock,
} from "@/components/common/awaiting-enrichment-lock";
import { NkrDialog } from "@/components/dialogs/nkr-dialog";
import { NkrForm } from "@/components/forms/nkr-form";
import { NkrTextInput } from "@/components/forms/nkr-input";
import { Button } from "@/components/ui/button";
import { createConcessionExecutionInfoAction } from "../application/create-concession-execution-info/create-concession-execution-info.action";
import type { CreateConcessionExecutionInfoInput } from "../application/create-concession-execution-info/create-concession-execution-info.validation";

const create = str.concessions.executionInfo.create;

// A report is usually filed for the year that has just ended, so the field
// starts there; the domain rule bounds whatever the officer types instead.
function previousCalendarYear(): number {
    return new Date().getFullYear() - 1;
}

// Asks the one thing the register cannot know — which year the report accounts
// for — and lands the officer in the form's first section.
export function CreateConcessionExecutionInfoDialog({
    basePath,
    concessionId,
}: {
    readonly basePath: string;
    readonly concessionId: string;
}) {
    const t = useTranslator();
    const isLocked = useAwaitingEnrichmentLock();
    const router = useRouter();
    const formRef = useRef<HTMLFormElement>(null);
    const [open, setOpen] = useState(false);

    const { isPending, reset, formProps } = useFormAction<
        CreateConcessionExecutionInfoInput,
        { executionInfoId: string; firstSectionId: string | null }
    >({
        action: createConcessionExecutionInfoAction,
        successMessage: create.created,
        onSuccessAction: ({ executionInfoId, firstSectionId }) => {
            closeDialog();

            if (firstSectionId === null) {
                router.refresh();
                return;
            }

            router.push(`${basePath}/${executionInfoId}/${firstSectionId}`);
        },
        toInputAction: (formData) => ({
            concessionId,
            reportingYear: Number(formData.get("reportingYear")),
        }),
    });

    function closeDialog() {
        setOpen(false);
        reset();
        formRef.current?.reset();
    }

    function handleOpenChange(next: boolean) {
        if (next) {
            setOpen(true);
            return;
        }
        // A pending create must finish before the dialog closes, so a late
        // failure cannot report against a dialog the officer has dismissed.
        if (isPending) {
            return;
        }
        closeDialog();
    }

    return (
        <>
            <AwaitingEnrichmentLockTooltip isLocked={isLocked}>
                <Button
                    color="orange"
                    disabled={isLocked}
                    onClick={() => setOpen(true)}
                    type="button"
                >
                    <IconPlus />
                    {t(create.button)}
                </Button>
            </AwaitingEnrichmentLockTooltip>
            <NkrDialog
                cancel={{ disabled: isPending, labelKeyword: create.cancel }}
                className="sm:max-w-md"
                confirm={{
                    disabled: isPending,
                    labelKeyword: isPending ? create.submitting : create.submit,
                    onClick: () => formRef.current?.requestSubmit(),
                }}
                onOpenChangeAction={handleOpenChange}
                open={open}
                title={create.dialogTitle}
            >
                <NkrForm className="grid gap-4" ref={formRef} {...formProps}>
                    <NkrTextInput
                        autoComplete="off"
                        defaultValue={previousCalendarYear()}
                        description={t(create.yearHelp)}
                        inputMode="numeric"
                        label={t(create.yearLabel)}
                        name="reportingYear"
                        required
                        type="number"
                    />
                </NkrForm>
            </NkrDialog>
        </>
    );
}
