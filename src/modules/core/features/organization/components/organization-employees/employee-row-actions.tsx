"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { employeeStatus } from "@/building-blocks/domain/employee-status";
import {
    NkrDropdownMenu,
    NkrDropdownMenuItem,
} from "@/components/common/nkr-dropdown-menu";
import { NkrConfirmationDialog } from "@/components/dialogs/nkr-confirmation-dialog";
import { updateEmployeeStatusAction } from "../../application/update-employee-status/update-employee-status.action";
import { UpdateEmployeeRolesDialog } from "./update-employee-roles-dialog";

export function EmployeeRowActions({
    availableRoles,
    canUpdateRoles,
    currentRoles,
    canUpdateStatus,
    currentStatus,
    employeeId,
}: {
    readonly availableRoles: readonly {
        value: string;
        labelKeyword: Keyword;
    }[];
    readonly canUpdateRoles: boolean;
    readonly currentRoles: string | null;
    readonly canUpdateStatus: boolean;
    readonly currentStatus: string;
    readonly employeeId: string;
}) {
    const t = useTranslator();
    const [rolesDialogOpen, setRolesDialogOpen] = useState(false);
    const [statusDialogOpen, setStatusDialogOpen] = useState(false);
    const [isUpdatingStatus, startUpdateStatus] = useTransition();

    function handleUpdateStatus() {
        startUpdateStatus(async () => {
            const result = await updateEmployeeStatusAction(
                employeeId,
                nextStatus,
            );

            if (result.isSuccess) {
                toast.success(
                    t(str.core.organizationProfile.employeeStatusUpdated),
                );
                setStatusDialogOpen(false);
                return;
            }

            toast.error(
                t(str.core.organizationProfile.employeeStatusUpdateFailed),
            );
        });
    }

    const isActive = currentStatus === employeeStatus.active;
    const nextStatus = isActive
        ? employeeStatus.blocked
        : employeeStatus.active;
    const statusLabel = isActive
        ? str.core.organizationProfile.blockEmployee
        : str.core.organizationProfile.activateEmployee;
    const statusConfirmKeyword = isActive
        ? str.core.organizationProfile.statusDialog.confirmBlock
        : str.core.organizationProfile.statusDialog.confirmActivate;
    const rolesLabel = canUpdateRoles
        ? str.core.organizationProfile.manageRoles
        : str.core.organizationProfile.viewRoles;

    return (
        <>
            <NkrDropdownMenu
                triggerLabel={str.core.organizationProfile.table.actions}
            >
                <NkrDropdownMenuItem
                    onClick={() => setStatusDialogOpen(true)}
                    disabled={!canUpdateStatus}
                    label={statusLabel}
                />
                <NkrDropdownMenuItem
                    onClick={() => setRolesDialogOpen(true)}
                    label={rolesLabel}
                />
            </NkrDropdownMenu>
            <NkrConfirmationDialog
                open={statusDialogOpen}
                onOpenChangeAction={setStatusDialogOpen}
                title={str.core.organizationProfile.statusDialog.title}
                keywords={[statusConfirmKeyword]}
                cancel={{ disabled: isUpdatingStatus }}
                confirm={{
                    disabled: isUpdatingStatus,
                    onClick: handleUpdateStatus,
                }}
            />
            <UpdateEmployeeRolesDialog
                availableRoles={availableRoles}
                canUpdate={canUpdateRoles}
                currentRoles={currentRoles}
                employeeId={employeeId}
                open={rolesDialogOpen}
                onOpenChangeAction={setRolesDialogOpen}
            />
        </>
    );
}
