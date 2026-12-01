"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { formValidationService } from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import {
    NkrDropdownMenu,
    NkrDropdownMenuItem,
} from "@/components/common/nkr-dropdown-menu";
import { NkrConfirmationDialog } from "@/components/dialogs/nkr-confirmation-dialog";
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import { deletePreliminaryControlAction } from "../application/delete-preliminary-control/delete-preliminary-control.action";
import { RenamePreliminaryControlDialog } from "./rename-preliminary-control-dialog";

export function PreliminaryControlActionsMenu({
    controlId,
    name,
    canDelete,
}: {
    readonly controlId: string;
    readonly name: string;
    readonly canDelete: boolean;
}) {
    const t = useTranslator();
    const [isDeleting, startDelete] = useTransition();
    const [isRenameOpen, setIsRenameOpen] = useState(false);
    const [isDeleteOpen, setIsDeleteOpen] = useState(false);

    function handleDelete() {
        startDelete(async () => {
            const result = await deletePreliminaryControlAction({ controlId });

            if (result.isSuccess) {
                setIsDeleteOpen(false);
                toast.success(t(str.preliminaryControl.delete.deleted));
                return;
            }

            formValidationService.showToastError(result.error, t);
        });
    }

    return (
        <>
            <NkrDropdownMenu triggerLabel={str.preliminaryControl.list.actions}>
                <NkrDropdownMenuItem
                    label={str.preliminaryControl.rename.open}
                    onClick={() => setIsRenameOpen(true)}
                />
                {canDelete ? (
                    <NkrDropdownMenuItem
                        label={str.preliminaryControl.delete.open}
                        onClick={() => setIsDeleteOpen(true)}
                        variant="destructive"
                    />
                ) : (
                    <TooltipProvider>
                        <Tooltip>
                            <TooltipTrigger render={<div />} tabIndex={0}>
                                <NkrDropdownMenuItem
                                    disabled
                                    label={str.preliminaryControl.delete.open}
                                    variant="destructive"
                                />
                            </TooltipTrigger>
                            <TooltipContent>
                                {t(str.preliminaryControl.delete.generatedHint)}
                            </TooltipContent>
                        </Tooltip>
                    </TooltipProvider>
                )}
            </NkrDropdownMenu>

            <RenamePreliminaryControlDialog
                controlId={controlId}
                name={name}
                onOpenChangeAction={setIsRenameOpen}
                open={isRenameOpen}
            />

            <NkrConfirmationDialog
                cancel={{ disabled: isDeleting }}
                confirm={{
                    color: "red",
                    disabled: isDeleting,
                    labelKeyword: str.preliminaryControl.delete.confirm,
                    onClick: handleDelete,
                }}
                description={str.preliminaryControl.delete.confirmDescription}
                descriptionValues={{ name }}
                onOpenChangeAction={setIsDeleteOpen}
                open={isDeleteOpen}
                title={str.preliminaryControl.delete.confirmTitle}
            />
        </>
    );
}
