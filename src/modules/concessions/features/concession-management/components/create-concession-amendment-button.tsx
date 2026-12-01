"use client";

import { IconPencilPlus } from "@tabler/icons-react";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import {
    AwaitingEnrichmentLockTooltip,
    useAwaitingEnrichmentLock,
} from "@/components/common/awaiting-enrichment-lock";
import { Button } from "@/components/ui/button";
// Imported by file path rather than through the concession feature's barrel,
// which is server-only and would pull the whole feature into this client bundle.
import { useConcessionAmendmentActions } from "../../concession/components/amendment/use-concession-amendment-actions";

// The same transition the workspace header offers: creates the amendment and
// navigates into it.
export function CreateConcessionAmendmentButton({
    concessionId,
    organizationId,
}: {
    readonly concessionId: string;
    readonly organizationId: string;
}) {
    const t = useTranslator();
    const isLocked = useAwaitingEnrichmentLock();
    const { isCreating, createAmendment } =
        useConcessionAmendmentActions(organizationId);

    return (
        <AwaitingEnrichmentLockTooltip isLocked={isLocked}>
            <Button
                color="blue"
                disabled={isCreating || isLocked}
                onClick={() => createAmendment(concessionId)}
                type="button"
            >
                <IconPencilPlus />
                {t(
                    isCreating
                        ? str.concessions.amendment.creating
                        : str.concessions.amendment.create,
                )}
            </Button>
        </AwaitingEnrichmentLockTooltip>
    );
}
