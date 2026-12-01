"use client";

import { IconPencilPlus, IconTrash } from "@tabler/icons-react";
import Link from "next/link";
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
import type { ConcessionAmendmentView } from "../../application/get-concession-amendment-view/get-concession-amendment-view";
import { useConcessionAmendmentActions } from "./use-concession-amendment-actions";

export function ConcessionAmendmentActions({
    organizationId,
    view,
}: {
    readonly organizationId: string;
    readonly view: ConcessionAmendmentView;
}) {
    const t = useTranslator();
    const isLocked = useAwaitingEnrichmentLock();
    const [discardOpen, setDiscardOpen] = useState(false);
    const { isCreating, isDiscarding, createAmendment, discardAmendment } =
        useConcessionAmendmentActions(organizationId);

    if (view.kind === "original") {
        // A pending-publication amendment may be merged and deleted at any
        // moment, so jumping to it risks landing on a 404.
        if (view.existingAmendmentIsPendingPublication) {
            return (
                <Button color="blue" disabled emphasis="secondary" size="sm">
                    {t(str.concessions.amendment.applying)}
                </Button>
            );
        }

        if (view.existingAmendmentId !== null) {
            return (
                <Button
                    color="blue"
                    emphasis="secondary"
                    nativeButton={false}
                    render={
                        <Link
                            href={`/concedent/${organizationId}/concessions/${view.existingAmendmentId}`}
                        />
                    }
                    size="sm"
                >
                    {t(str.concessions.amendment.goTo)}
                </Button>
            );
        }

        if (!view.canCreate) {
            return null;
        }

        return (
            <AwaitingEnrichmentLockTooltip isLocked={isLocked}>
                <Button
                    color="blue"
                    disabled={isCreating || isLocked}
                    emphasis="tertiary"
                    onClick={() => createAmendment(view.concessionId)}
                    size="sm"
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

    if (view.kind === "amendment" && view.canDiscard) {
        return (
            <>
                <AwaitingEnrichmentLockTooltip
                    isLocked={view.isEnrichmentWorkingCopy}
                    messageKeyword={
                        str.common.migratedRecord.errors
                            .workingCopyNotDiscardable
                    }
                >
                    <Button
                        color="red"
                        disabled={isDiscarding || view.isEnrichmentWorkingCopy}
                        emphasis="tertiary"
                        onClick={() => setDiscardOpen(true)}
                        size="sm"
                    >
                        <IconTrash />
                        {t(str.concessions.amendment.discard)}
                    </Button>
                </AwaitingEnrichmentLockTooltip>
                <NkrConfirmationDialog
                    cancel={{ disabled: isDiscarding }}
                    confirm={{
                        color: "red",
                        labelKeyword: isDiscarding
                            ? str.concessions.amendment.discarding
                            : str.concessions.amendment.discard,
                        disabled: isDiscarding,
                        onClick: () =>
                            discardAmendment(view.amendmentId, {
                                redirectToOriginal: true,
                            }),
                    }}
                    description={
                        str.concessions.amendment.discardConfirmDescription
                    }
                    keywords={[]}
                    onOpenChangeAction={setDiscardOpen}
                    open={discardOpen}
                    title={str.concessions.amendment.discardConfirmTitle}
                />
            </>
        );
    }

    return null;
}
