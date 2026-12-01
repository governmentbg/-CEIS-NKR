"use client";

import { useRef, useState } from "react";
import { useFormAction } from "@/building-blocks/application/forms";
import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { NkrDialog } from "@/components/dialogs/nkr-dialog";
import { NkrCheckboxGroup } from "@/components/forms/nkr-checkbox-group";
import { NkrForm } from "@/components/forms/nkr-form";
import { updateEmployeeRolesAction } from "../../application/update-employee-roles/update-employee-roles.action";

function parseRoles(currentRoles: string | null): string[] {
    if (!currentRoles) return [];
    return currentRoles
        .split(",")
        .map((r) => r.trim())
        .filter(Boolean);
}

export function UpdateEmployeeRolesDialog({
    availableRoles,
    canUpdate,
    currentRoles,
    employeeId,
    open,
    onOpenChangeAction,
}: {
    readonly availableRoles: readonly {
        value: string;
        labelKeyword: Keyword;
    }[];
    readonly canUpdate: boolean;
    readonly currentRoles: string | null;
    readonly employeeId: string;
    readonly open: boolean;
    readonly onOpenChangeAction: (open: boolean) => void;
}) {
    const t = useTranslator();
    const formRef = useRef<HTMLFormElement>(null);
    const [selectedRoles, setSelectedRoles] = useState<string[]>(() =>
        parseRoles(currentRoles),
    );

    const { isPending, reset, formProps } = useFormAction<string[]>({
        action: (roles) => updateEmployeeRolesAction(employeeId, roles),
        successMessage: str.core.organizationProfile.rolesDialog.saved,
        onSuccessAction: () => onOpenChangeAction(false),
        toInputAction: () => selectedRoles,
    });

    // The dialog stays mounted across opens, so re-seed the selection from the
    // latest currentRoles prop each time it opens (otherwise it keeps the roles
    // captured at first mount and ignores saved updates).
    const [wasOpen, setWasOpen] = useState(open);
    if (open !== wasOpen) {
        setWasOpen(open);
        if (open) {
            setSelectedRoles(parseRoles(currentRoles));
            reset();
        }
    }

    return (
        <NkrDialog
            cancel={{
                labelKeyword: str.core.organizationProfile.rolesDialog.close,
            }}
            confirm={{
                show: canUpdate,
                disabled: isPending,
                labelKeyword: isPending
                    ? str.core.organizationProfile.rolesDialog.saving
                    : str.core.organizationProfile.rolesDialog.save,
                onClick: () => formRef.current?.requestSubmit(),
            }}
            onOpenChangeAction={onOpenChangeAction}
            open={open}
            title={str.core.organizationProfile.rolesDialog.title}
        >
            <NkrForm className="grid gap-4" ref={formRef} {...formProps}>
                <NkrCheckboxGroup
                    disabled={!canUpdate}
                    label={t(str.core.organizationProfile.rolesDialog.roles)}
                    name="roles"
                    options={availableRoles.map((role) => ({
                        value: role.value,
                        label: t(role.labelKeyword),
                    }))}
                    values={selectedRoles}
                    onValuesChange={setSelectedRoles}
                />
            </NkrForm>
        </NkrDialog>
    );
}
