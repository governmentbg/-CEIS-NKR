"use client";

import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import type {
    PublicationFormStatus,
    PublicationFormVisualModel,
} from "@/building-blocks/publication-forms-shared/domain";
import { PublicationFormSectionEditor } from "@/components/publication-forms";
import { saveProcedurePublicationDraftAction } from "../application/save-procedure-publication-draft/save-procedure-publication-draft.action";
import { ProcedurePublicationExportButton } from "./procedure-publication-export-button";

interface ProcedurePublicationSectionEditorProps {
    readonly procedurePublicationId: string;
    readonly status: PublicationFormStatus;
    readonly statusKeyword: Keyword;
    readonly model: PublicationFormVisualModel;
    readonly publicationNumber: string | null;
    readonly sectionId: string;
    readonly sectionBasePath: string;
}

// Binds the procedure's own save action and export button to the shared
// editor, and notes the publication number beside the status.
export function ProcedurePublicationSectionEditor({
    procedurePublicationId,
    status,
    statusKeyword,
    model,
    publicationNumber,
    sectionId,
    sectionBasePath,
}: ProcedurePublicationSectionEditorProps) {
    const t = useTranslator();

    return (
        <PublicationFormSectionEditor
            exportButton={() => (
                <ProcedurePublicationExportButton
                    procedurePublicationId={procedurePublicationId}
                />
            )}
            headerNote={
                publicationNumber !== null && (
                    <span className="text-muted-foreground text-sm">
                        {t(str.procedures.publication.publicationNumber, {
                            value: publicationNumber,
                        })}
                    </span>
                )
            }
            model={model}
            saveDraft={(answers) =>
                saveProcedurePublicationDraftAction({
                    procedurePublicationId,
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
