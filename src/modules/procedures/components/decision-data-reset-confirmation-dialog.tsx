"use client";

import {
    type Keyword,
    str,
} from "@/building-blocks/application/localization-client";
import { NkrConfirmationDialog } from "@/components/dialogs/nkr-confirmation-dialog";

export function DecisionDataResetConfirmationDialog({
    open,
    description,
    onConfirmAction,
    onCancelAction,
}: {
    readonly open: boolean;
    readonly description: Keyword;
    readonly onConfirmAction: () => void;
    readonly onCancelAction: () => void;
}) {
    return (
        <NkrConfirmationDialog
            confirm={{
                labelKeyword: str.procedures.decision.dataReset.confirm,
                onClick: onConfirmAction,
            }}
            description={description}
            onOpenChangeAction={(nextOpen) => {
                if (!nextOpen) {
                    onCancelAction();
                }
            }}
            open={open}
            title={str.procedures.decision.dataReset.confirmTitle}
        />
    );
}
