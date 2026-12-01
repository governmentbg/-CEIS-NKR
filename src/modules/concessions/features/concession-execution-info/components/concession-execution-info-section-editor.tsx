"use client";

import type { Keyword } from "@/building-blocks/application/localization-client";
import type {
    PublicationFormStatus,
    PublicationFormVisualModel,
} from "@/building-blocks/publication-forms-shared/domain";
import { PublicationFormSectionEditor } from "@/components/publication-forms";
import { saveConcessionExecutionInfoDraftAction } from "../application/save-concession-execution-info-draft/save-concession-execution-info-draft.action";
import { ConcessionExecutionInfoExportButton } from "./concession-execution-info-export-button";

interface ConcessionExecutionInfoSectionEditorProps {
    readonly executionInfoId: string;
    readonly status: PublicationFormStatus;
    readonly statusKeyword: Keyword;
    readonly model: PublicationFormVisualModel;
    readonly sectionId: string;
    readonly sectionBasePath: string;
}

// Binds the report's own save action and export button to the shared editor.
export function ConcessionExecutionInfoSectionEditor({
    executionInfoId,
    status,
    statusKeyword,
    model,
    sectionId,
    sectionBasePath,
}: ConcessionExecutionInfoSectionEditorProps) {
    return (
        <PublicationFormSectionEditor
            exportButton={({ beforeExport }) => (
                <ConcessionExecutionInfoExportButton
                    beforeExport={beforeExport}
                    executionInfoId={executionInfoId}
                />
            )}
            model={model}
            saveDraft={(answers) =>
                saveConcessionExecutionInfoDraftAction({
                    executionInfoId,
                    answers,
                })
            }
            sectionBasePath={sectionBasePath}
            sectionId={sectionId}
            status={status}
            statusKeyword={statusKeyword}
        />
    );
}
