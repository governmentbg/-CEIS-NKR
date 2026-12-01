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
import { createTerminationDecisionAction } from "../application/create-termination-decision/create-termination-decision.action";
import type { ProcedureTerminationView } from "../application/get-procedure-termination-view/get-procedure-termination-view";

// The termination affordance for the procedure workspace header bar: on a live
// procedure with no decision yet, a Start-termination button; once a decision
// exists, nothing, because the decisions list then links to it.
export function ProcedureTerminationActions({
    organizationId,
    view,
}: {
    readonly organizationId: string;
    readonly view: ProcedureTerminationView;
}) {
    const t = useTranslator();
    const isLocked = useAwaitingEnrichmentLock();
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const [isPending, startTransition] = useTransition();

    const terminationPath = `/concedent/${organizationId}/procedures/${view.procedureId}/termination-decision`;

    if (view.terminationDecisionId !== null || !view.canStartTermination) {
        return null;
    }

    function startTermination() {
        startTransition(async () => {
            const result = await createTerminationDecisionAction({
                procedureId: view.procedureId,
            });

            if (!result.isSuccess) {
                formValidationService.showToastError(result.error, t, true);
                return;
            }

            setOpen(false);
            toast.success(t(str.procedures.terminationDecision.started));
            router.push(terminationPath);
        });
    }

    return (
        <>
            <AwaitingEnrichmentLockTooltip isLocked={isLocked}>
                <Button
                    color="red"
                    disabled={isPending || isLocked}
                    emphasis="tertiary"
                    onClick={() => setOpen(true)}
                    size="sm"
                >
                    <IconBan />
                    {t(
                        isPending
                            ? str.procedures.terminationDecision.starting
                            : str.procedures.terminationDecision.start,
                    )}
                </Button>
            </AwaitingEnrichmentLockTooltip>
            <NkrConfirmationDialog
                cancel={{ disabled: isPending }}
                confirm={{
                    color: "red",
                    labelKeyword: isPending
                        ? str.procedures.terminationDecision.starting
                        : str.procedures.terminationDecision.start,
                    disabled: isPending,
                    onClick: startTermination,
                }}
                description={
                    str.procedures.terminationDecision.startConfirmDescription
                }
                keywords={[]}
                onOpenChangeAction={setOpen}
                open={open}
                title={str.procedures.terminationDecision.startConfirmTitle}
            />
        </>
    );
}
