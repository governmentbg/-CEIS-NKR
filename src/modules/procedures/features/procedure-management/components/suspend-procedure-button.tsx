"use client";

import { IconPlayerPause } from "@tabler/icons-react";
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
import { suspendProcedureAction } from "../../procedure/application/suspend-procedure/suspend-procedure.action";

const suspend = str.procedures.management.suspend;

export function SuspendProcedureButton({
    procedureId,
}: {
    readonly procedureId: string;
}) {
    const t = useTranslator();
    const isLocked = useAwaitingEnrichmentLock();
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const [isPending, startTransition] = useTransition();
    const labelKeyword = isPending ? suspend.submitting : suspend.trigger;

    function suspendProcedure() {
        startTransition(async () => {
            const result = await suspendProcedureAction({ procedureId });

            if (!result.isSuccess) {
                formValidationService.showToastError(result.error, t, true);
                return;
            }

            setOpen(false);
            toast.success(t(suspend.suspended));
            router.refresh();
        });
    }

    return (
        <>
            <AwaitingEnrichmentLockTooltip isLocked={isLocked}>
                <Button
                    color="orange"
                    disabled={isPending || isLocked}
                    onClick={() => setOpen(true)}
                    type="button"
                >
                    <IconPlayerPause />
                    {t(labelKeyword)}
                </Button>
            </AwaitingEnrichmentLockTooltip>
            <NkrConfirmationDialog
                cancel={{ disabled: isPending }}
                confirm={{
                    color: "orange",
                    labelKeyword,
                    disabled: isPending,
                    onClick: suspendProcedure,
                }}
                description={suspend.confirmDescription}
                keywords={[]}
                onOpenChangeAction={setOpen}
                open={open}
                title={suspend.title}
            />
        </>
    );
}
