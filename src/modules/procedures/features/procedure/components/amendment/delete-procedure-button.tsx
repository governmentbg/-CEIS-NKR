"use client";

import { IconTrash } from "@tabler/icons-react";
import { useState } from "react";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { NkrConfirmationDialog } from "@/components/dialogs/nkr-confirmation-dialog";
import { Button } from "@/components/ui/button";
import { useAmendmentActions } from "./use-amendment-actions";

const deleteCopy = str.procedures.delete;

// Rendered only on an eligible draft — still a draft, never an amendment (a
// repeat draft is a plain draft as far as this is concerned) — so by the time
// it is on screen the gate is met. The Server Action re-checks it regardless:
// what was rendered is never the control. A successful delete leaves this
// procedure unreachable (every read treats a soft-deleted row as not found),
// so it redirects to the listing rather than refreshing in place.
export function DeleteProcedureButton({
    organizationId,
    procedureId,
}: {
    readonly organizationId: string;
    readonly procedureId: string;
}) {
    const t = useTranslator();
    const [open, setOpen] = useState(false);
    const { isDeleting, deleteProcedure } = useAmendmentActions(organizationId);

    function handleDelete() {
        deleteProcedure(procedureId, { redirectToListing: true });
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
