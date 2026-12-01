"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { str } from "@/building-blocks/application/localization-client";
import { AwaitingEnrichmentLockTooltip } from "@/components/common/awaiting-enrichment-lock";
import {
    NkrDropdownMenu,
    NkrDropdownMenuItem,
} from "@/components/common/nkr-dropdown-menu";
import { NkrConfirmationDialog } from "@/components/dialogs/nkr-confirmation-dialog";
import { ConcessionStatus } from "../../domain/concession-status";
import { useConcessionAmendmentActions } from "./use-concession-amendment-actions";

// The per-row overflow menu on the concessions listing: Go to amendment once
// one exists, or Create amendment while the concession is in force, plus
// Delete for an eligible plain draft (never an amendment — the listing never
// shows one as a row of its own; the concedent reaches it through the
// original's Go to amendment). A row that offers nothing omits the trigger
// entirely.
export function ConcessionAmendmentRowActions({
    organizationId,
    concessionId,
    canCreateAmendment,
    canDelete,
    amendmentId,
    amendmentStatus,
    isAwaitingGazetteConfirmation,
    isAwaitingEnrichment,
    isEnrichedThroughWorkingCopy,
}: {
    readonly organizationId: string;
    readonly concessionId: string;
    readonly canCreateAmendment: boolean;
    readonly canDelete: boolean;
    readonly amendmentId: string | null;
    readonly amendmentStatus: ConcessionStatus | null;
    readonly isAwaitingGazetteConfirmation: boolean;
    readonly isAwaitingEnrichment: boolean;
    readonly isEnrichedThroughWorkingCopy: boolean;
}) {
    const router = useRouter();
    const [discardOpen, setDiscardOpen] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const {
        isCreating,
        isDiscarding,
        isDeleting,
        createAmendment,
        discardAmendment,
        deleteConcession,
    } = useConcessionAmendmentActions(organizationId);

    if (amendmentId === null && !canCreateAmendment && !canDelete) {
        return null;
    }

    const canDiscardAmendment =
        amendmentId !== null && amendmentStatus === ConcessionStatus.Draft;

    return (
        <>
            <NkrDropdownMenu triggerLabel={str.concessions.amendment.actions}>
                {amendmentId === null ? (
                    canCreateAmendment && (
                        <AwaitingEnrichmentLockTooltip
                            className="flex"
                            isLocked={isAwaitingEnrichment}
                        >
                            <NkrDropdownMenuItem
                                className="w-full"
                                disabled={isCreating || isAwaitingEnrichment}
                                label={str.concessions.amendment.create}
                                onClick={() => createAmendment(concessionId)}
                            />
                        </AwaitingEnrichmentLockTooltip>
                    )
                ) : (
                    <>
                        {/* A pending-publication amendment may be merged and
                            deleted at any moment, so jumping to it risks
                            landing on a 404 — unless it is waiting on the
                            officer to report its notice's Държавен вестник
                            issue, which is done on the amendment itself. */}
                        <NkrDropdownMenuItem
                            disabled={
                                amendmentStatus ===
                                    ConcessionStatus.PendingPublication &&
                                !isAwaitingGazetteConfirmation
                            }
                            label={str.concessions.amendment.goTo}
                            onClick={() =>
                                router.push(
                                    `/concedent/${organizationId}/concessions/${amendmentId}`,
                                )
                            }
                        />
                        {canDiscardAmendment && (
                            <AwaitingEnrichmentLockTooltip
                                className="flex"
                                isLocked={isEnrichedThroughWorkingCopy}
                                messageKeyword={
                                    str.common.migratedRecord.errors
                                        .workingCopyNotDiscardable
                                }
                            >
                                <NkrDropdownMenuItem
                                    className="w-full"
                                    disabled={
                                        isDiscarding ||
                                        isEnrichedThroughWorkingCopy
                                    }
                                    label={str.concessions.amendment.discard}
                                    onClick={() => setDiscardOpen(true)}
                                    variant="destructive"
                                />
                            </AwaitingEnrichmentLockTooltip>
                        )}
                    </>
                )}
                {canDelete && (
                    <NkrDropdownMenuItem
                        disabled={isDeleting}
                        label={str.concessions.delete.action}
                        onClick={() => setDeleteOpen(true)}
                        variant="destructive"
                    />
                )}
            </NkrDropdownMenu>
            {canDiscardAmendment && (
                <NkrConfirmationDialog
                    cancel={{ disabled: isDiscarding }}
                    confirm={{
                        color: "red",
                        labelKeyword: isDiscarding
                            ? str.concessions.amendment.discarding
                            : str.concessions.amendment.discard,
                        disabled: isDiscarding,
                        onClick: () => discardAmendment(amendmentId),
                    }}
                    description={
                        str.concessions.amendment.discardConfirmDescription
                    }
                    keywords={[]}
                    onOpenChangeAction={setDiscardOpen}
                    open={discardOpen}
                    title={str.concessions.amendment.discardConfirmTitle}
                />
            )}
            {canDelete && (
                <NkrConfirmationDialog
                    cancel={{ disabled: isDeleting }}
                    confirm={{
                        color: "red",
                        labelKeyword: isDeleting
                            ? str.concessions.delete.deleting
                            : str.concessions.delete.action,
                        disabled: isDeleting,
                        onClick: () => deleteConcession(concessionId),
                    }}
                    description={str.concessions.delete.confirmDescription}
                    keywords={[]}
                    onOpenChangeAction={setDeleteOpen}
                    open={deleteOpen}
                    title={str.concessions.delete.confirmTitle}
                />
            )}
        </>
    );
}
