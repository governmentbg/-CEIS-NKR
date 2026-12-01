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
import { setBanStatusAction } from "../../application/set-ban-status/set-ban-status.action";

export function UserActionsMenu({
    userId,
    banned,
}: {
    readonly userId: string;
    readonly banned: boolean;
}) {
    const t = useTranslator();
    const [isUpdating, startUpdate] = useTransition();
    const [isConfirmOpen, setIsConfirmOpen] = useState(false);

    function handleConfirm() {
        const nextBanned = !banned;

        startUpdate(async () => {
            const result = await setBanStatusAction(userId, nextBanned);

            if (result.isSuccess) {
                setIsConfirmOpen(false);
                toast.success(
                    t(
                        nextBanned
                            ? str.core.systemUsers.userBlocked
                            : str.core.systemUsers.userActivated,
                    ),
                );
                return;
            }

            toast.error(
                t(
                    nextBanned
                        ? str.core.systemUsers.blockUserFailed
                        : str.core.systemUsers.activateUserFailed,
                ),
            );
        });
    }

    return (
        <>
            <NkrDropdownMenu triggerLabel={str.core.systemUsers.table.actions}>
                <NkrDropdownMenuItem
                    onClick={() => setIsConfirmOpen(true)}
                    label={
                        banned
                            ? str.core.systemUsers.activateUser
                            : str.core.systemUsers.blockUser
                    }
                />
            </NkrDropdownMenu>

            <NkrConfirmationDialog
                open={isConfirmOpen}
                onOpenChangeAction={setIsConfirmOpen}
                title={
                    banned
                        ? str.core.systemUsers.activateUserConfirmTitle
                        : str.core.systemUsers.blockUserConfirmTitle
                }
                description={
                    banned
                        ? str.core.systemUsers.activateUserConfirmDescription
                        : str.core.systemUsers.blockUserConfirmDescription
                }
                keywords={[]}
                cancel={{ disabled: isUpdating }}
                confirm={{
                    labelKeyword: banned
                        ? str.core.systemUsers.activateUser
                        : str.core.systemUsers.blockUser,
                    disabled: isUpdating,
                    onClick: handleConfirm,
                }}
            />
        </>
    );
}
