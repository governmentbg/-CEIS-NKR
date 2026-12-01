"use client";

import {
    useAutosaveDraft,
    useFlushBeforeNavigate,
    useRefreshOnHistoryTraversal,
} from "@/building-blocks/application/forms";
import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import type { Result } from "@/building-blocks/domain/result";
import {
    isPublicationFormEditable,
    type PublicationFormAnswers,
    PublicationFormStatus,
    type PublicationFormVisualModel,
} from "@/building-blocks/publication-forms-shared/domain";
import { Badge } from "@/components/ui/badge";
import { PublicationFormSectionRenderer } from "./publication-form-section-renderer";

export interface PublicationFormSectionEditorProps {
    readonly status: PublicationFormStatus;
    readonly statusKeyword: Keyword;
    readonly model: PublicationFormVisualModel;
    readonly sectionId: string;
    readonly sectionBasePath: string;
    // Persists the answers; the owning module binds its own action and the id
    // of its own record, so the editor never learns which module it serves.
    readonly saveDraft: (answers: PublicationFormAnswers) => Promise<Result>;
    // The export control, rendered opposite the status. It receives the
    // autosave flush so a preview never reads a stale draft.
    readonly exportButton: (props: {
        readonly beforeExport: () => Promise<boolean>;
    }) => React.ReactNode;
    // Anything the owning module shows beside the status badge, such as a
    // notice's publication number.
    readonly headerNote?: React.ReactNode;
}

// The one section editor behind every publication form page: the procedure
// notices, the concession notices and the execution-information reports differ
// only in the save action they bind, the export button they render and what
// they note beside the status, so those three are the props and the autosave
// wiring, the navigation guard and the renderer call live here once.
export function PublicationFormSectionEditor({
    status,
    statusKeyword,
    model,
    sectionId,
    sectionBasePath,
    saveDraft,
    exportButton,
    headerNote,
}: PublicationFormSectionEditorProps) {
    const t = useTranslator();
    const { error, scheduleSave, flush } =
        useAutosaveDraft<PublicationFormAnswers>({
            action: saveDraft,
            successMessage: str.publicationForms.saved,
        });

    const isEditable = isPublicationFormEditable(status);
    const isAwaitingStoredAnswers = useRefreshOnHistoryTraversal();

    useFlushBeforeNavigate({ flush, enabled: isEditable });

    return (
        <div className="flex flex-col gap-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <span className="text-muted-foreground text-sm">
                        {t(str.publicationForms.statusLabel)}
                    </span>
                    <Badge
                        variant={
                            status === PublicationFormStatus.PublicationFailed
                                ? "destructive"
                                : "secondary"
                        }
                    >
                        {t(statusKeyword)}
                    </Badge>
                    {headerNote}
                </div>
                {exportButton({ beforeExport: flush })}
            </div>
            <PublicationFormSectionRenderer
                answers={model.answers}
                boundFieldSources={model.boundFieldSources}
                disabled={!isEditable || isAwaitingStoredAnswers}
                error={error}
                onAnswersChange={scheduleSave}
                pageLayout={model.pageLayout}
                readOnlyNodeKeys={model.readOnlyNodeKeys}
                schema={model.schema}
                sectionBasePath={sectionBasePath}
                sectionId={sectionId}
            />
        </div>
    );
}
