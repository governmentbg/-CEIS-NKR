"use client";

import { IconBan } from "@tabler/icons-react";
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
import { terminateProcedureAction } from "../../procedure/application/terminate-procedure/terminate-procedure.action";

const termination = str.procedures.terminationDecision;

// A "terminate and repeat" decision opens a repeat procedure in the same act,
// so the concedent is taken straight into it rather than left on a procedure
// that has nothing more to do.
export function TerminateProcedureButton({
    createsRepeatProcedure,
    organizationId,
    procedureId,
}: {
    readonly createsRepeatProcedure: boolean;
    readonly organizationId: string;
    readonly procedureId: string;
}) {
    const t = useTranslator();
    const isLocked = useAwaitingEnrichmentLock();
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const [isPending, startTransition] = useTransition();
    const labelKeyword = isPending
        ? termination.terminating
        : termination.terminate;

    function terminate() {
        startTransition(async () => {
            const result = await terminateProcedureAction({ procedureId });

            if (!result.isSuccess) {
                formValidationService.showToastError(result.error, t, true);
                return;
            }

            setOpen(false);
            toast.success(t(termination.terminated));

            if (result.value.repeatProcedureId) {
                router.push(
                    `/concedent/${organizationId}/procedures/${result.value.repeatProcedureId}`,
                );
                return;
            }

            router.refresh();
        });
    }

    return (
        <>
            <AwaitingEnrichmentLockTooltip isLocked={isLocked}>
                <Button
                    color="red"
                    disabled={isPending || isLocked}
                    onClick={() => setOpen(true)}
                    type="button"
                >
                    <IconBan />
                    {t(labelKeyword)}
                </Button>
            </AwaitingEnrichmentLockTooltip>
            <NkrConfirmationDialog
                cancel={{ disabled: isPending }}
                confirm={{
                    color: "red",
                    labelKeyword,
                    disabled: isPending,
                    onClick: terminate,
                }}
                description={termination.terminateConfirmDescription}
                keywords={
                    createsRepeatProcedure
                        ? [termination.terminateRepeatHint]
                        : []
                }
                onOpenChangeAction={setOpen}
                open={open}
                title={termination.terminateConfirmTitle}
            />
        </>
    );
}
