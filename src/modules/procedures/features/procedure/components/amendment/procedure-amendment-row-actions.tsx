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
import { ProcedureStatus } from "../../domain/procedure-status";
import { useAmendmentActions } from "./use-amendment-actions";

// The per-row overflow menu on the procedures listing: Go to amendment once
// one exists, or Create amendment while the status still allows starting one,
// plus Delete for an eligible plain draft (never an amendment — a complaint
// decision creates one on a suspended procedure, and the listing itself never
// shows the amendment as a row of its own; a repeat draft has no amendment of
// its own either, so it is offered Delete like any other draft). A row that
// offers nothing omits the trigger entirely.
export function ProcedureAmendmentRowActions({
    organizationId,
    procedureId,
    canCreateAmendment,
    canDelete,
    amendmentId,
    amendmentStatus,
    isAwaitingGazetteConfirmation,
    isAwaitingEnrichment,
}: {
    readonly organizationId: string;
    readonly procedureId: string;
    readonly canCreateAmendment: boolean;
    readonly canDelete: boolean;
    readonly amendmentId: string | null;
    readonly amendmentStatus: ProcedureStatus | null;
    readonly isAwaitingGazetteConfirmation: boolean;
    readonly isAwaitingEnrichment: boolean;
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
        deleteProcedure,
    } = useAmendmentActions(organizationId);

    if (amendmentId === null && !canCreateAmendment && !canDelete) {
        return null;
    }

    const canDiscardAmendment =
        amendmentId !== null && amendmentStatus === ProcedureStatus.Draft;

    return (
        <>
            <NkrDropdownMenu triggerLabel={str.procedures.amendment.actions}>
                {amendmentId === null ? (
                    canCreateAmendment && (
                        <AwaitingEnrichmentLockTooltip
                            className="flex"
                            isLocked={isAwaitingEnrichment}
                        >
                            <NkrDropdownMenuItem
                                className="w-full"
                                disabled={isCreating || isAwaitingEnrichment}
                                label={str.procedures.amendment.create}
                                onClick={() => createAmendment(procedureId)}
                            />
                        </AwaitingEnrichmentLockTooltip>
                    )
                ) : (
                    <>
                        {/* A pending-publication amendment may be merged and
                            deleted at any moment, so jumping to it risks
                            landing on a 404 — unless it is waiting on the
                            officer to report its corrigendum's Държавен вестник
                            issue, which is done on the amendment itself. */}
                        <NkrDropdownMenuItem
                            disabled={
                                amendmentStatus ===
                                    ProcedureStatus.PendingPublication &&
                                !isAwaitingGazetteConfirmation
                            }
                            label={str.procedures.amendment.goTo}
                            onClick={() =>
                                router.push(
                                    `/concedent/${organizationId}/procedures/${amendmentId}`,
                                )
                            }
                        />
                        {canDiscardAmendment && (
                            <NkrDropdownMenuItem
                                disabled={isDiscarding}
                                label={str.procedures.amendment.discard}
                                onClick={() => setDiscardOpen(true)}
                                variant="destructive"
                            />
                        )}
                    </>
                )}
                {canDelete && (
                    <NkrDropdownMenuItem
                        disabled={isDeleting}
                        label={str.procedures.delete.action}
                        onClick={() => setDeleteOpen(true)}
                        variant="destructive"
                    />
                )}
            </NkrDropdownMenu>
            {canDiscardAmendment && (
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
                        onClick: () => discardAmendment(amendmentId),
                    }}
                />
            )}
            {canDelete && (
                <NkrConfirmationDialog
                    open={deleteOpen}
                    onOpenChangeAction={setDeleteOpen}
                    title={str.procedures.delete.confirmTitle}
                    description={str.procedures.delete.confirmDescription}
                    keywords={[]}
                    cancel={{ disabled: isDeleting }}
                    confirm={{
                        color: "red",
                        labelKeyword: isDeleting
                            ? str.procedures.delete.deleting
                            : str.procedures.delete.action,
                        disabled: isDeleting,
                        onClick: () => deleteProcedure(procedureId),
                    }}
                />
            )}
        </>
    );
}
