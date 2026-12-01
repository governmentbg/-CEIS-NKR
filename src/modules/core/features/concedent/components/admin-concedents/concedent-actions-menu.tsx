"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import {
    type OrganizationStatus,
    organizationStatus,
} from "@/building-blocks/domain/organization-status";
import {
    NkrDropdownMenu,
    NkrDropdownMenuItem,
} from "@/components/common/nkr-dropdown-menu";
import { NkrConfirmationDialog } from "@/components/dialogs/nkr-confirmation-dialog";
import { updateOrganizationStatusAction } from "../../../organization/application/update-organization-status/update-organization-status.action";

export function ConcedentActionsMenu({
    organizationId,
    status,
}: {
    readonly organizationId: string;
    readonly status: OrganizationStatus;
}) {
    const t = useTranslator();
    const [isUpdating, startUpdate] = useTransition();
    const [isConfirmOpen, setIsConfirmOpen] = useState(false);

    const isBlocked = status === organizationStatus.blocked;

    function handleConfirm() {
        const nextStatus = isBlocked
            ? organizationStatus.active
            : organizationStatus.blocked;

        startUpdate(async () => {
            const result = await updateOrganizationStatusAction(
                organizationId,
                nextStatus,
            );

            if (result.isSuccess) {
                setIsConfirmOpen(false);
                toast.success(
                    t(
                        isBlocked
                            ? str.core.concedents.organizationActivated
                            : str.core.concedents.organizationBlocked,
                    ),
                );
                return;
            }

            toast.error(
                t(
                    isBlocked
                        ? str.core.concedents.activateOrganizationFailed
                        : str.core.concedents.blockOrganizationFailed,
                ),
            );
        });
    }

    return (
        <>
            <NkrDropdownMenu triggerLabel={str.core.concedents.table.actions}>
                <NkrDropdownMenuItem
                    onClick={() => setIsConfirmOpen(true)}
                    label={
                        isBlocked
                            ? str.core.concedents.activateOrganization
                            : str.core.concedents.blockOrganization
                    }
                />
            </NkrDropdownMenu>

            <NkrConfirmationDialog
                open={isConfirmOpen}
                onOpenChangeAction={setIsConfirmOpen}
                title={
                    isBlocked
                        ? str.core.concedents.activateOrganizationConfirmTitle
                        : str.core.concedents.blockOrganizationConfirmTitle
                }
                description={
                    isBlocked
                        ? str.core.concedents
                              .activateOrganizationConfirmDescription
                        : str.core.concedents
                              .blockOrganizationConfirmDescription
                }
                keywords={[]}
                cancel={{ disabled: isUpdating }}
                confirm={{
                    labelKeyword: isBlocked
                        ? str.core.concedents.activateOrganization
                        : str.core.concedents.blockOrganization,
                    disabled: isUpdating,
                    onClick: handleConfirm,
                }}
            />
        </>
    );
}
