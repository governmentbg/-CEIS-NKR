"use client";

import { str } from "@/building-blocks/application/localization-client";
import { NkrConfirmationDialog } from "./nkr-confirmation-dialog";

/**
 * Unsaved-changes confirmation, preset with the shared dialog copy. Pair it with
 * `useUnsavedChangesGuard`: pass `isDialogOpen` as `open`, and the hook's
 * `keepEditing`/`confirmDiscard` as the handlers.
 */
export function NkrUnsavedChangesDialog({
    open,
    onKeepEditingAction,
    onDiscardAction,
}: {
    readonly open: boolean;
    readonly onKeepEditingAction: () => void;
    readonly onDiscardAction: () => void;
}) {
    return (
        <NkrConfirmationDialog
            open={open}
            onOpenChangeAction={(next) => {
                if (!next) {
                    onKeepEditingAction();
                }
            }}
            title={str.core.dialog.unsavedChangesTitle}
            keywords={[str.core.dialog.unsavedChangesBody]}
            cancel={{ labelKeyword: str.core.dialog.keepEditing }}
            confirm={{
                labelKeyword: str.core.dialog.discard,
                onClick: onDiscardAction,
            }}
        />
    );
}
