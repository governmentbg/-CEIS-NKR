"use client";

import { IconTrash } from "@tabler/icons-react";
import { useState } from "react";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { NkrConfirmationDialog } from "@/components/dialogs/nkr-confirmation-dialog";
import { Button } from "@/components/ui/button";
import { useConcessionAmendmentActions } from "./use-concession-amendment-actions";

const deleteCopy = str.concessions.delete;

// Rendered only on an eligible draft — still a draft, never an amendment,
// never one a completed procedure produced — so by the time it is on screen
// every half of the gate is met.
// The Server Action re-checks them regardless: what was rendered is never the
// control. A successful delete leaves this concession unreachable (every read
// treats a soft-deleted row as not found), so it redirects to the listing
// rather than refreshing in place.
export function DeleteConcessionButton({
    organizationId,
    concessionId,
}: {
    readonly organizationId: string;
    readonly concessionId: string;
}) {
    const t = useTranslator();
    const [open, setOpen] = useState(false);
    const { isDeleting, deleteConcession } =
        useConcessionAmendmentActions(organizationId);

    function handleDelete() {
        deleteConcession(concessionId, { redirectToListing: true });
    }

    return (
        <>
            <Button
                color="red"
                emphasis="tertiary"
                disabled={isDeleting}
                onClick={() => setOpen(true)}
                type="button"
            >
                <IconTrash />
                {t(deleteCopy.action)}
            </Button>
            <NkrConfirmationDialog
                cancel={{ disabled: isDeleting }}
                confirm={{
                    color: "red",
                    labelKeyword: isDeleting
                        ? deleteCopy.deleting
                        : deleteCopy.action,
                    disabled: isDeleting,
                    onClick: handleDelete,
                }}
                description={deleteCopy.confirmDescription}
                keywords={[]}
                onOpenChangeAction={setOpen}
                open={open}
                title={deleteCopy.confirmTitle}
            />
        </>
    );
}
