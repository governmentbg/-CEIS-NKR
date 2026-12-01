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
import { saveConcessionPublicationDraftAction } from "../application/save-concession-publication-draft/save-concession-publication-draft.action";
import { ConcessionPublicationExportButton } from "./concession-publication-export-button";

interface ConcessionPublicationSectionEditorProps {
    readonly concessionPublicationId: string;
    readonly status: PublicationFormStatus;
    readonly statusKeyword: Keyword;
    readonly model: PublicationFormVisualModel;
    readonly publicationNumber: string | null;
    readonly sectionId: string;
    readonly sectionBasePath: string;
}

// Binds the concession's own save action and export button to the shared
// editor, and notes the minted publication number beside the status.
export function ConcessionPublicationSectionEditor({
    concessionPublicationId,
    status,
    statusKeyword,
    model,
    publicationNumber,
    sectionId,
    sectionBasePath,
}: ConcessionPublicationSectionEditorProps) {
    const t = useTranslator();

    return (
        <PublicationFormSectionEditor
            exportButton={({ beforeExport }) => (
                <ConcessionPublicationExportButton
                    beforeExport={beforeExport}
                    concessionPublicationId={concessionPublicationId}
                />
            )}
            headerNote={
                publicationNumber !== null && (
                    <span className="text-muted-foreground text-sm">
                        {t(str.concessions.publication.publicationNumber, {
                            value: publicationNumber,
                        })}
                    </span>
                )
            }
            model={model}
            saveDraft={(answers) =>
                saveConcessionPublicationDraftAction({
                    concessionPublicationId,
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
