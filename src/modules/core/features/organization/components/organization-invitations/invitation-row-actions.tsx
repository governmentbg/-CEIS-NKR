"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import {
    NkrDropdownMenu,
    NkrDropdownMenuItem,
} from "@/components/common/nkr-dropdown-menu";
import { NkrConfirmationDialog } from "@/components/dialogs/nkr-confirmation-dialog";
import { cancelOrganizationInvitationAction } from "../../application/cancel-organization-invitation/cancel-organization-invitation.action";

export function InvitationRowActions({
    canCancelInvitation,
    invitationId,
}: {
    readonly canCancelInvitation: boolean;
    readonly invitationId: string;
}) {
    const t = useTranslator();
    const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
    const [isCancelling, startCancel] = useTransition();

    function handleCancel() {
        startCancel(async () => {
            const result =
                await cancelOrganizationInvitationAction(invitationId);

            if (result.isSuccess) {
                toast.success(
                    t(str.core.organizationProfile.invitationCancelled),
                );
                setCancelDialogOpen(false);
                return;
            }

            toast.error(t(str.core.organizationProfile.invitationCancelFailed));
        });
    }

    if (!canCancelInvitation) {
        return null;
    }

    return (
        <>
            <NkrDropdownMenu
                triggerLabel={str.core.organizationProfile.table.actions}
            >
                <NkrDropdownMenuItem
                    onClick={() => setCancelDialogOpen(true)}
                    disabled={isCancelling}
                    label={str.core.organizationProfile.cancelInvitation}
                />
            </NkrDropdownMenu>
            <NkrConfirmationDialog
                open={cancelDialogOpen}
                onOpenChangeAction={setCancelDialogOpen}
                title={
                    str.core.organizationProfile.cancelInvitationDialog.title
                }
                keywords={[
                    str.core.organizationProfile.cancelInvitationDialog
                        .confirmText,
                ]}
                cancel={{ disabled: isCancelling }}
                confirm={{
                    disabled: isCancelling,
                    onClick: handleCancel,
                }}
            />
        </>
    );
}
