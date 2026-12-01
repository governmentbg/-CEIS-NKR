"use client";

import { useState } from "react";

import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { NkrConfirmationDialog } from "@/components/dialogs/nkr-confirmation-dialog";
import { Button } from "@/components/ui/button";

const enrichment = str.common.migratedRecord.enrichment;

export function MigratedRecordEnrichmentSaveButton({
    confirmDescription,
    isPending,
    onConfirmAction,
}: {
    readonly confirmDescription: Keyword;
    readonly isPending: boolean;
    readonly onConfirmAction: () => void;
}) {
    const t = useTranslator();
    const [open, setOpen] = useState(false);

    function confirm() {
        setOpen(false);
        onConfirmAction();
    }

    return (
        <>
            <Button
                disabled={isPending}
                onClick={() => setOpen(true)}
                type="button"
            >
                {t(isPending ? enrichment.saving : enrichment.save)}
            </Button>
            <NkrConfirmationDialog
                confirm={{
                    disabled: isPending,
                    labelKeyword: enrichment.save,
                    onClick: confirm,
                }}
                description={confirmDescription}
                onOpenChangeAction={setOpen}
                open={open}
                title={enrichment.confirmTitle}
            />
        </>
    );
}
