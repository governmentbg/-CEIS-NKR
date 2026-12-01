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
import { deleteConcessionaireSelectionDecisionAction } from "../application/delete-concessionaire-selection-decision/delete-concessionaire-selection-decision.action";

const selection = str.procedures.concessionaireSelectionDecision;

interface ConcessionaireSelectionDecisionDeleteProps {
    readonly concessionaireSelectionDecisionId: string;
    readonly organizationId: string;
}

// Discards a selection decision that is still being prepared. An unsigned
// second-place decision blocks completing the procedure, so deleting it is also
// the way back to completing it on the first decision.
function useConcessionaireSelectionDecisionDeletion({
    concessionaireSelectionDecisionId,
    organizationId,
}: ConcessionaireSelectionDecisionDeleteProps) {
    const t = useTranslator();
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const [isPending, startTransition] = useTransition();
    const labelKeyword = isPending ? selection.deleting : selection.delete;

    function remove() {
        startTransition(async () => {
            const result = await deleteConcessionaireSelectionDecisionAction({
                concessionaireSelectionDecisionId,
            });

            if (!result.isSuccess) {
                formValidationService.showToastError(result.error, t, true);
                return;
            }

            setOpen(false);
            toast.success(t(selection.deleted));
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
            description={selection.deleteConfirmDescription}
            keywords={[]}
            onOpenChangeAction={setOpen}
            open={open}
            title={selection.deleteConfirmTitle}
        />
    );

    return {
        confirmationDialog,
        isPending,
        labelKeyword,
        openConfirmation: () => setOpen(true),
    };
}

export function ConcessionaireSelectionDecisionDeleteAction(
    props: ConcessionaireSelectionDecisionDeleteProps,
) {
    const t = useTranslator();
    const { confirmationDialog, isPending, labelKeyword, openConfirmation } =
        useConcessionaireSelectionDecisionDeletion(props);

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

export function ConcessionaireSelectionDecisionDeletableRowMenu({
    href,
    ...props
}: ConcessionaireSelectionDecisionDeleteProps & { readonly href: string }) {
    const { confirmationDialog, isPending, labelKeyword, openConfirmation } =
        useConcessionaireSelectionDecisionDeletion(props);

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
