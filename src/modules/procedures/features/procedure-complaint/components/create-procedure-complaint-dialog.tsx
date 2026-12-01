"use client";

import { IconPlus } from "@tabler/icons-react";
import { useState } from "react";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import {
    AwaitingEnrichmentLockTooltip,
    useAwaitingEnrichmentLock,
} from "@/components/common/awaiting-enrichment-lock";
import { NkrConfirmationDialog } from "@/components/dialogs/nkr-confirmation-dialog";
import { Button } from "@/components/ui/button";
import { useComplaintActions } from "./use-complaint-actions";

export function CreateProcedureComplaintDialog({
    basePath,
    procedureId,
    canCreate,
}: {
    readonly basePath: string;
    readonly procedureId: string;
    readonly canCreate: boolean;
}) {
    const t = useTranslator();
    const isLocked = useAwaitingEnrichmentLock();
    const [open, setOpen] = useState(false);
    const { isCreating, createComplaint } = useComplaintActions({
        basePath,
        procedureId,
    });

    return (
        <>
            <AwaitingEnrichmentLockTooltip isLocked={isLocked}>
                <Button
                    color="blue"
                    disabled={!canCreate || isCreating || isLocked}
                    onClick={() => setOpen(true)}
                    title={
                        canCreate
                            ? undefined
                            : t(
                                  str.procedures.complaints.create
                                      .unavailableHint,
                              )
                    }
                    type="button"
                >
                    <IconPlus />
                    {t(str.procedures.complaints.create.trigger)}
                </Button>
            </AwaitingEnrichmentLockTooltip>
            <NkrConfirmationDialog
                cancel={{ disabled: isCreating }}
                confirm={{
                    color: "blue",
                    disabled: isCreating,
                    labelKeyword: isCreating
                        ? str.procedures.complaints.create.submitting
                        : str.procedures.complaints.create.submit,
                    onClick: createComplaint,
                }}
                description={str.procedures.complaints.create.description}
                keywords={[]}
                onOpenChangeAction={setOpen}
                open={open}
                title={str.procedures.complaints.create.title}
            />
        </>
    );
}
