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
// Imported by file path rather than through the concession feature's barrel,
// which is server-only and would pull the whole feature into this client bundle.
import { terminateConcessionAction } from "../../concession/application/terminate-concession/terminate-concession.action";

const terminate = str.concessions.management.terminate;

// Rendered only on the executable terminate card, so by the time it is on
// screen both halves of the gate are met. The Server Action re-checks them
// regardless: what was rendered is never the control.
export function TerminateConcessionButton({
    concessionId,
}: {
    readonly concessionId: string;
}) {
    const t = useTranslator();
    const isLocked = useAwaitingEnrichmentLock();
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const [isPending, startTransition] = useTransition();

    function terminateConcession() {
        startTransition(async () => {
            const result = await terminateConcessionAction({ concessionId });

            if (!result.isSuccess) {
                // A refused termination has a reason the operator must see — a
                // wrong status, or the gate lost to a concurrent change — and
                // silence would read as a broken button.
                formValidationService.showToastError(result.error, t, true);
                return;
            }

            setOpen(false);
            toast.success(t(terminate.terminated));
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
                    {t(terminate.button)}
                </Button>
            </AwaitingEnrichmentLockTooltip>
            <NkrConfirmationDialog
                cancel={{ disabled: isPending }}
                confirm={{
                    color: "red",
                    labelKeyword: terminate.confirmAction,
                    disabled: isPending,
                    onClick: terminateConcession,
                }}
                description={terminate.confirmDescription}
                keywords={[]}
                onOpenChangeAction={setOpen}
                open={open}
                title={terminate.confirmTitle}
            />
        </>
    );
}
