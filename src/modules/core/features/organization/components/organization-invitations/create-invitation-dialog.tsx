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
import { NkrTextInput } from "@/components/forms/nkr-input";
import { Button } from "@/components/ui/button";
import { createOrganizationInvitationAction } from "../../application/create-organization-invitation/create-organization-invitation.action";
import type { CreateOrganizationInvitationFormInput } from "../../application/create-organization-invitation/create-organization-invitation.validation";

type AvailableRole = {
    readonly value: string;
    readonly labelKeyword: Keyword;
};

const initialSelectedRoles: string[] = [];

export function CreateInvitationDialog({
    availableRoles,
    organizationId,
}: {
    readonly availableRoles: readonly AvailableRole[];
    readonly organizationId: string;
}) {
    const t = useTranslator();
    const formRef = useRef<HTMLFormElement>(null);
    const [open, setOpen] = useState(false);
    const [selectedRoles, setSelectedRoles] =
        useState<string[]>(initialSelectedRoles);

    const { isPending, reset, formProps } =
        useFormAction<CreateOrganizationInvitationFormInput>({
            action: createOrganizationInvitationAction,
            successMessage: str.core.organizationProfile.invitationCreated,
            onSuccessAction: () => handleOpenChange(false),
            toInputAction: (formData) => ({
                email: String(formData.get("email") ?? ""),
                organizationId,
                roles: selectedRoles,
            }),
        });

    function handleOpenChange(nextOpen: boolean) {
        setOpen(nextOpen);
        if (!nextOpen) {
            setSelectedRoles(initialSelectedRoles);
            reset();
            formRef.current?.reset();
        }
    }

    return (
        <>
            <Button
                emphasis="primary"
                onClick={() => setOpen(true)}
                size="default"
            >
                {t(str.core.organizationProfile.invite)}
            </Button>

            <NkrDialog
                cancel={{
                    labelKeyword:
                        str.core.organizationProfile.inviteDialog.close,
                    disabled: isPending,
                }}
                confirm={{
                    disabled: isPending,
                    labelKeyword: isPending
                        ? str.core.organizationProfile.inviteDialog.submitting
                        : str.core.organizationProfile.inviteDialog.submit,
                    onClick: () => formRef.current?.requestSubmit(),
                }}
                onOpenChangeAction={handleOpenChange}
                open={open}
                title={str.core.organizationProfile.inviteDialog.title}
            >
                <NkrForm className="grid gap-4" ref={formRef} {...formProps}>
                    <NkrTextInput
                        autoComplete="email"
                        label={t(
                            str.core.organizationProfile.inviteDialog.email,
                        )}
                        name="email"
                        placeholder={t(
                            str.core.organizationProfile.inviteDialog
                                .emailPlaceholder,
                        )}
                        type="email"
                    />

                    <NkrCheckboxGroup
                        label={t(
                            str.core.organizationProfile.inviteDialog.roles,
                        )}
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
        </>
    );
}
