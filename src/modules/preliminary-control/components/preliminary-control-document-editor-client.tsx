"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
    formValidationService,
    useUnsavedChangesGuard,
} from "@/building-blocks/application/forms";
import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { NkrUnsavedChangesDialog } from "@/components/dialogs/nkr-unsaved-changes-dialog";
import { RichTextEditor } from "@/components/rich-text-editor/rich-text-editor";
import type { RichTextEditorFeature } from "@/components/rich-text-editor/rich-text-editor-extensions";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { generatePreliminaryControlDocumentAction } from "../application/generate-preliminary-control-document/generate-preliminary-control-document.action";
import { savePreliminaryControlDocumentAction } from "../application/save-preliminary-control-document/save-preliminary-control-document.action";
import type { ProcedureBatchPreliminaryControlDocumentType } from "../domain/procedure-batch-preliminary-control-document-type";
import {
    type PreliminaryControlVersionRow,
    PreliminaryControlVersionsTable,
} from "./preliminary-control-versions-table";

// The PDF registers only PT Serif and no monospace font with Cyrillic glyphs.
const disabledEditorFeatures: ReadonlyArray<RichTextEditorFeature> = [
    "fontFamily",
    "code",
    "codeBlock",
];

export function PreliminaryControlDocumentEditorClient({
    controlId,
    type,
    active,
    versions,
}: {
    readonly controlId: string;
    readonly type: ProcedureBatchPreliminaryControlDocumentType;
    readonly active: {
        readonly id: string;
        readonly updatedAt: string;
        readonly htmlContent: string;
        readonly hasPdf: boolean;
    };
    readonly versions: readonly PreliminaryControlVersionRow[];
}) {
    const t = useTranslator();
    const [htmlContent, setHtmlContent] = useState(active.htmlContent);
    const [isDirty, setIsDirty] = useState(false);
    const [pendingAction, setPendingAction] = useState<
        "save" | "generate" | null
    >(null);
    const [isPending, startTransition] = useTransition();

    const {
        isDialogOpen: showUnsavedChanges,
        confirmDiscard,
        keepEditing,
    } = useUnsavedChangesGuard({ isDirty });

    function submit(
        kind: "save" | "generate",
        action:
            | typeof savePreliminaryControlDocumentAction
            | typeof generatePreliminaryControlDocumentAction,
        successMessage: Keyword,
    ) {
        setPendingAction(kind);
        startTransition(async () => {
            const result = await action({
                controlId,
                type,
                htmlContent,
                versionId: active.id,
                versionUpdatedAt: active.updatedAt,
            });
            setPendingAction(null);

            if (result.isSuccess) {
                setIsDirty(false);
                toast.success(t(successMessage));
                return;
            }

            formValidationService.showToastError(result.error, t);
        });
    }

    const canGenerate = isDirty || !active.hasPdf;

    return (
        <div className="grid gap-6">
            <Field>
                <FieldLabel>
                    {t(str.preliminaryControl.editor.content)}
                </FieldLabel>
                <RichTextEditor
                    content={active.htmlContent}
                    disabledFeatures={disabledEditorFeatures}
                    onChangeAction={(nextHtmlContent) => {
                        setHtmlContent(nextHtmlContent);
                        setIsDirty(true);
                    }}
                />
            </Field>
            <div className="flex flex-wrap gap-2">
                <Button
                    color="blue"
                    disabled={isPending}
                    emphasis="secondary"
                    onClick={() =>
                        submit(
                            "save",
                            savePreliminaryControlDocumentAction,
                            str.preliminaryControl.editor.saved,
                        )
                    }
                    type="button"
                >
                    {t(
                        pendingAction === "save"
                            ? str.preliminaryControl.editor.saving
                            : str.preliminaryControl.editor.save,
                    )}
                </Button>
                <Button
                    color="orange"
                    disabled={isPending || !canGenerate}
                    onClick={() =>
                        submit(
                            "generate",
                            generatePreliminaryControlDocumentAction,
                            str.preliminaryControl.editor.generated,
                        )
                    }
                    type="button"
                >
                    {t(
                        pendingAction === "generate"
                            ? str.preliminaryControl.editor.generating
                            : str.preliminaryControl.editor.generate,
                    )}
                </Button>
            </div>
            <PreliminaryControlVersionsTable
                controlId={controlId}
                versions={versions}
            />
            <NkrUnsavedChangesDialog
                onDiscardAction={confirmDiscard}
                onKeepEditingAction={keepEditing}
                open={showUnsavedChanges}
            />
        </div>
    );
}
