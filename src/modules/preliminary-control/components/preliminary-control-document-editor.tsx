import { notFound } from "next/navigation";
import { getPreliminaryControlDocumentView } from "../application/get-preliminary-control-document-view/get-preliminary-control-document-view";
import type { ProcedureBatchPreliminaryControlDocumentType } from "../domain/procedure-batch-preliminary-control-document-type";
import { PreliminaryControlDocumentEditorClient } from "./preliminary-control-document-editor-client";

export async function PreliminaryControlDocumentEditor({
    controlId,
    type,
}: {
    readonly controlId: string;
    readonly type: ProcedureBatchPreliminaryControlDocumentType;
}) {
    const view = await getPreliminaryControlDocumentView({ controlId, type });
    if (!view) {
        notFound();
    }

    return (
        <PreliminaryControlDocumentEditorClient
            active={{
                id: view.active.id,
                updatedAt: view.active.updatedAt.toISOString(),
                htmlContent: view.active.htmlContent,
                hasPdf: view.active.hasPdf,
            }}
            controlId={view.control.id}
            type={view.type}
            versions={view.versions}
        />
    );
}
