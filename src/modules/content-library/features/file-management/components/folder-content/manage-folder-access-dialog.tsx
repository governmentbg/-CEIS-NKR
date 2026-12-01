"use client";

import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { formValidationService } from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { NkrConfirmationDialog } from "@/components/dialogs/nkr-confirmation-dialog";
import { NkrDialog } from "@/components/dialogs/nkr-dialog";
import { NkrCheckbox } from "@/components/forms/nkr-checkbox";
import { Input } from "@/components/ui/input";
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import { updateFolderAccessAction } from "../../application/update-folder-access/update-folder-access.action";

export function ManageFolderAccessDialog({
    currentAccessOrganizationIds,
    folderId,
    onOpenChangeAction,
    open,
    organizationOptions,
    parentAccessOrganizationIds,
}: {
    readonly currentAccessOrganizationIds: readonly string[];
    readonly folderId: string;
    readonly onOpenChangeAction: (open: boolean) => void;
    readonly open: boolean;
    readonly organizationOptions: readonly {
        readonly organizationId: string;
        readonly organizationName: string;
    }[];
    readonly parentAccessOrganizationIds: readonly string[];
}) {
    const t = useTranslator();
    const [selectedIds, setSelectedIds] = useState<string[]>([
        ...currentAccessOrganizationIds,
    ]);
    const [searchTerm, setSearchTerm] = useState("");
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [isUpdating, startUpdate] = useTransition();

    const [wasOpen, setWasOpen] = useState(open);
    if (open !== wasOpen) {
        setWasOpen(open);
        if (open) {
            setSelectedIds([...currentAccessOrganizationIds]);
            setSearchTerm("");
        }
    }

    const filteredOptions = useMemo(() => {
        const normalizedSearchTerm = searchTerm.trim().toLocaleLowerCase();
        if (!normalizedSearchTerm) {
            return organizationOptions;
        }
        return organizationOptions.filter((option) =>
            option.organizationName
                .toLocaleLowerCase()
                .includes(normalizedSearchTerm),
        );
    }, [organizationOptions, searchTerm]);

    function toggleOrganization(organizationId: string, checked: boolean) {
        setSelectedIds((current) =>
            checked
                ? [...current, organizationId]
                : current.filter((id) => id !== organizationId),
        );
    }

    function handleSave() {
        onOpenChangeAction(false);
        setConfirmOpen(true);
    }

    function handleConfirm() {
        startUpdate(async () => {
            const result = await updateFolderAccessAction({
                folderId,
                organizationIds: selectedIds,
            });

            if (!result.isSuccess) {
                toast.error(
                    formValidationService.translateErrorMessageKeyword(
                        result.error.messageKeyword,
                        t,
                    ),
                );
                return;
            }

            setConfirmOpen(false);
            toast.success(t(str.contentLibrary.folderAccess.updated));
        });
    }

    return (
        <>
            <NkrDialog
                className="sm:max-w-lg"
                confirm={{
                    labelKeyword: str.contentLibrary.folderAccess.save,
                    onClick: handleSave,
                }}
                onOpenChangeAction={onOpenChangeAction}
                open={open}
                title={str.contentLibrary.folderAccess.manageAccess}
            >
                <div className="grid gap-3">
                    <Input
                        aria-label={t(
                            str.contentLibrary.folderAccess.organizationsLabel,
                        )}
                        autoComplete="off"
                        onChange={(event) => setSearchTerm(event.target.value)}
                        placeholder={t(str.core.tableSearch.placeholder)}
                        type="search"
                        value={searchTerm}
                    />
                    <TooltipProvider>
                        <div className="flex max-h-72 flex-col gap-1 overflow-y-auto overscroll-contain">
                            {filteredOptions.length > 0 ? (
                                filteredOptions.map((option) => {
                                    const isLockedByParent =
                                        parentAccessOrganizationIds.includes(
                                            option.organizationId,
                                        );
                                    const checkboxRow = (
                                        <NkrCheckbox
                                            checked={selectedIds.includes(
                                                option.organizationId,
                                            )}
                                            disabled={isLockedByParent}
                                            label={option.organizationName}
                                            onCheckedChange={(checked) =>
                                                toggleOrganization(
                                                    option.organizationId,
                                                    checked,
                                                )
                                            }
                                        />
                                    );

                                    if (!isLockedByParent) {
                                        return (
                                            <div key={option.organizationId}>
                                                {checkboxRow}
                                            </div>
                                        );
                                    }

                                    return (
                                        <Tooltip key={option.organizationId}>
                                            <TooltipTrigger render={<div />}>
                                                {checkboxRow}
                                            </TooltipTrigger>
                                            <TooltipContent>
                                                {t(
                                                    str.contentLibrary
                                                        .folderAccess
                                                        .lockedByParentTooltip,
                                                )}
                                            </TooltipContent>
                                        </Tooltip>
                                    );
                                })
                            ) : (
                                <p className="text-muted-foreground text-sm">
                                    {t(
                                        str.contentLibrary.folderAccess
                                            .noOrganizationsFound,
                                    )}
                                </p>
                            )}
                        </div>
                    </TooltipProvider>
                </div>
            </NkrDialog>
            <NkrConfirmationDialog
                open={confirmOpen}
                onOpenChangeAction={setConfirmOpen}
                title={str.contentLibrary.folderAccess.confirmTitle}
                description={str.contentLibrary.folderAccess.confirmDescription}
                keywords={[]}
                cancel={{ disabled: isUpdating }}
                confirm={{
                    disabled: isUpdating,
                    onClick: handleConfirm,
                }}
            />
        </>
    );
}
