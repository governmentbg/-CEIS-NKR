"use client";

import { IconPencilPlus, IconTrash } from "@tabler/icons-react";
import { useState } from "react";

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
import type { ProcedureAmendmentView } from "../../application/get-procedure-amendment-view/get-procedure-amendment-view";
import { useAmendmentActions } from "./use-amendment-actions";

// The amendment affordances for the procedure workspace header bar: on an
// original, a Create-amendment button while no amendment exists and the status
// still allows it; on a draft amendment, a Discard action guarded by a
// confirmation dialog. An existing amendment is instead linked from the banner
// below the breadcrumb.
export function ProcedureAmendmentActions({
    organizationId,
    view,
}: {
    readonly organizationId: string;
    readonly view: ProcedureAmendmentView;
}) {
    const t = useTranslator();
    const isLocked = useAwaitingEnrichmentLock();
    const [discardOpen, setDiscardOpen] = useState(false);
    const { isCreating, isDiscarding, createAmendment, discardAmendment } =
        useAmendmentActions(organizationId);

    if (view.kind === "original") {
        // A pending-publication amendment may be merged and deleted at any
        // moment, so jumping to it risks landing on a 404.
        if (view.existingAmendmentIsPendingPublication) {
            return (
                <Button color="blue" disabled emphasis="secondary" size="sm">
                    {t(str.procedures.amendment.applying)}
                </Button>
            );
        }

        if (view.existingAmendmentId !== null || !view.canCreate) {
            return null;
        }

        return (
            <AwaitingEnrichmentLockTooltip isLocked={isLocked}>
                <Button
                    color="blue"
                    emphasis="tertiary"
                    disabled={isCreating || isLocked}
                    onClick={() => createAmendment(view.procedureId)}
                    size="sm"
                >
                    <IconPencilPlus />
                    {t(
                        isCreating
                            ? str.procedures.amendment.creating
                            : str.procedures.amendment.create,
                    )}
                </Button>
            </AwaitingEnrichmentLockTooltip>
        );
    }

    if (view.kind === "amendment" && view.canDiscard) {
        return (
            <>
                <Button
                    color="red"
                    emphasis="tertiary"
                    disabled={isDiscarding}
                    onClick={() => setDiscardOpen(true)}
                    size="sm"
                >
                    <IconTrash />
                    {t(str.procedures.amendment.discard)}
                </Button>
                <NkrConfirmationDialog
                    open={discardOpen}
                    onOpenChangeAction={setDiscardOpen}
                    title={str.procedures.amendment.discardConfirmTitle}
                    description={
                        str.procedures.amendment.discardConfirmDescription
                    }
                    keywords={[]}
                    cancel={{ disabled: isDiscarding }}
                    confirm={{
                        color: "red",
                        labelKeyword: isDiscarding
                            ? str.procedures.amendment.discarding
                            : str.procedures.amendment.discard,
                        disabled: isDiscarding,
                        onClick: () =>
                            discardAmendment(view.amendmentId, {
                                redirectToOriginal: true,
                            }),
                    }}
                />
            </>
        );
    }

    return null;
}
