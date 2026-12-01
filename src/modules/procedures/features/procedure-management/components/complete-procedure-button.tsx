"use client";

import { IconCircleCheck } from "@tabler/icons-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { formValidationService } from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import {
    AwaitingEnrichmentLockTooltip,
    useAwaitingEnrichmentLock,
} from "@/components/common/awaiting-enrichment-lock";
import { NkrConfirmationDialog } from "@/components/dialogs/nkr-confirmation-dialog";
import { Button } from "@/components/ui/button";
// Imported by file path rather than the procedure barrel: that barrel reaches
// server-only modules a client component cannot bundle.
import { completeProcedureAction } from "../../procedure/application/complete-procedure/complete-procedure.action";

const complete = str.procedures.concessionaireSelectionDecision.complete;

export function CompleteProcedureButton({
    procedureId,
}: {
    readonly procedureId: string;
}) {
    const t = useTranslator();
    const isLocked = useAwaitingEnrichmentLock();
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const [isPending, startTransition] = useTransition();
    const labelKeyword = isPending ? complete.submitting : complete.submit;

    function completeProcedure() {
        startTransition(async () => {
            const result = await completeProcedureAction({ procedureId });

            if (!result.isSuccess) {
                formValidationService.showToastError(result.error, t, true);
                return;
            }

            setOpen(false);
            toast.success(t(complete.completed));
            router.refresh();
        });
    }

    return (
        <>
            <AwaitingEnrichmentLockTooltip isLocked={isLocked}>
                <Button
                    color="green"
                    disabled={isPending || isLocked}
                    onClick={() => setOpen(true)}
                    type="button"
                >
                    <IconCircleCheck />
                    {t(labelKeyword)}
                </Button>
            </AwaitingEnrichmentLockTooltip>
            <NkrConfirmationDialog
                cancel={{ disabled: isPending }}
                confirm={{
                    color: "green",
                    labelKeyword,
                    disabled: isPending,
                    onClick: completeProcedure,
                }}
                description={complete.confirmDescription}
                keywords={[]}
                onOpenChangeAction={setOpen}
                open={open}
                title={complete.confirmTitle}
            />
        </>
    );
}
