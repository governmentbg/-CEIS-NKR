"use client";

import { IconTrash } from "@tabler/icons-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { formValidationService } from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { DecisionRowMenu } from "@/components/common/decision-row-menu";
import { NkrDropdownMenuItem } from "@/components/common/nkr-dropdown-menu";
import { NkrConfirmationDialog } from "@/components/dialogs/nkr-confirmation-dialog";
import { Button } from "@/components/ui/button";
import { deleteTerminationDecisionAction } from "../application/delete-termination-decision/delete-termination-decision.action";

const termination = str.procedures.terminationDecision;

interface TerminationDecisionDeleteProps {
    readonly organizationId: string;
    readonly terminationDecisionId: string;
}

// Discards a termination decision the concedent started but decided not to
// pursue. Its page disappears with the decision, so the user lands on the
// decisions list.
function useTerminationDecisionDeletion({
    organizationId,
    terminationDecisionId,
}: TerminationDecisionDeleteProps) {
    const t = useTranslator();
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const [isPending, startTransition] = useTransition();
    const labelKeyword = isPending ? termination.deleting : termination.delete;

    function remove() {
        startTransition(async () => {
            const result = await deleteTerminationDecisionAction({
                terminationDecisionId,
            });

            if (!result.isSuccess) {
                formValidationService.showToastError(result.error, t, true);
                return;
            }

            setOpen(false);
            toast.success(t(termination.deleted));
            router.push(
                `/concedent/${organizationId}/procedures/${result.value.procedureId}/decisions`,
            );
        });
    }

    const confirmationDialog = (
        <NkrConfirmationDialog
            cancel={{ disabled: isPending }}
            confirm={{
                color: "red",
                labelKeyword,
                disabled: isPending,
                onClick: remove,
            }}
            description={termination.deleteConfirmDescription}
            keywords={[]}
            onOpenChangeAction={setOpen}
            open={open}
            title={termination.deleteConfirmTitle}
        />
    );

    return {
        confirmationDialog,
        isPending,
        labelKeyword,
        openConfirmation: () => setOpen(true),
    };
}

export function TerminationDecisionDeleteAction(
    props: TerminationDecisionDeleteProps,
) {
    const t = useTranslator();
    const { confirmationDialog, isPending, labelKeyword, openConfirmation } =
        useTerminationDecisionDeletion(props);

    return (
        <>
            <Button
                color="red"
                disabled={isPending}
                emphasis="tertiary"
                onClick={openConfirmation}
                size="sm"
                type="button"
            >
                <IconTrash />
                {t(labelKeyword)}
            </Button>
            {confirmationDialog}
        </>
    );
}

export function TerminationDecisionDeletableRowMenu({
    href,
    ...props
}: TerminationDecisionDeleteProps & { readonly href: string }) {
    const { confirmationDialog, isPending, labelKeyword, openConfirmation } =
        useTerminationDecisionDeletion(props);

    return (
        <>
            <DecisionRowMenu href={href}>
                <NkrDropdownMenuItem
                    disabled={isPending}
                    label={labelKeyword}
                    onClick={openConfirmation}
                    variant="destructive"
                />
            </DecisionRowMenu>
            {confirmationDialog}
        </>
    );
}
