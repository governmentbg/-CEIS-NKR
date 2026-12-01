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
// Imported by file path rather than the procedure barrel: that barrel reaches
// server-only modules a client component cannot bundle.
import { useAmendmentActions } from "../../procedure/components/amendment/use-amendment-actions";

// The same transition the workspace header offers: creates the amendment and
// navigates into it.
export function CreateProcedureAmendmentButton({
    organizationId,
    procedureId,
}: {
    readonly organizationId: string;
    readonly procedureId: string;
}) {
    const t = useTranslator();
    const isLocked = useAwaitingEnrichmentLock();
    const { isCreating, createAmendment } = useAmendmentActions(organizationId);

    return (
        <AwaitingEnrichmentLockTooltip isLocked={isLocked}>
            <Button
                color="blue"
                disabled={isCreating || isLocked}
                onClick={() => createAmendment(procedureId)}
                type="button"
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
