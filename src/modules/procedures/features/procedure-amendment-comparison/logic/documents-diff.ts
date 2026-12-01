import { formatDate } from "@/building-blocks/application/format";
import {
    str,
    type Translator,
} from "@/building-blocks/application/localization";
import {
    getProcedureDocumentTypeLabel,
    type ProcedureDocumentComparisonItem,
    ProcedureDocumentStatus,
    ProcedureDocumentType,
} from "../../procedure-documents";

export interface DocumentAddedChange {
    readonly kind: "added";
    readonly name: string;
    readonly description: string;
}

export interface DocumentRemovedChange {
    readonly kind: "removed";
    readonly name: string;
    readonly description: string;
}

export interface DocumentUpdatedChange {
    readonly kind: "updated";
    readonly oldName: string;
    readonly newName: string;
    readonly oldDescription: string;
    readonly newDescription: string;
    readonly reuploadNoteLabel: string | null;
}

export type DocumentChange =
    | DocumentAddedChange
    | DocumentRemovedChange
    | DocumentUpdatedChange;

export interface DocumentTypeGroupDiff {
    readonly typeLabel: string;
    readonly changes: readonly DocumentChange[];
}

export interface DocumentsDiff {
    readonly hasChanges: boolean;
    readonly typeGroups: readonly DocumentTypeGroupDiff[];
}

export interface DiffProcedureDocumentsInput {
    readonly original: readonly ProcedureDocumentComparisonItem[];
    readonly amendment: readonly ProcedureDocumentComparisonItem[];
    readonly translate: Translator;
}

function activeEntry(document: ProcedureDocumentComparisonItem) {
    return document.entries.find((entry) => entry.isActive) ?? null;
}

function documentName(document: ProcedureDocumentComparisonItem): string {
    return activeEntry(document)?.documentName ?? "";
}

// Matched by the sourceProcedureDocumentId/sourceProcedureDocumentEntryId
// lineage the amendment copy carries — never by name, which a re-upload or a
// rename would make unreliable.
export function diffProcedureDocuments(
    input: DiffProcedureDocumentsInput,
): DocumentsDiff {
    const { original, amendment, translate } = input;
    const originalById = new Map(
        original.map((document) => [document.id, document]),
    );
    const changesByType = new Map<ProcedureDocumentType, DocumentChange[]>();

    const pushChange = (
        type: ProcedureDocumentType,
        change: DocumentChange,
    ): void => {
        const existing = changesByType.get(type);

        if (existing) {
            existing.push(change);
        } else {
            changesByType.set(type, [change]);
        }
    };

    for (const amendmentDocument of amendment) {
        if (amendmentDocument.sourceProcedureDocumentId === null) {
            // A document added and then deleted again within the same amendment
            // never reaches the original, so it is not a change to report.
            if (amendmentDocument.status === ProcedureDocumentStatus.Active) {
                pushChange(amendmentDocument.type, {
                    kind: "added",
                    name: documentName(amendmentDocument),
                    description: amendmentDocument.description,
                });
            }

            continue;
        }

        const originalDocument = originalById.get(
            amendmentDocument.sourceProcedureDocumentId,
        );

        if (!originalDocument) {
            continue;
        }

        if (amendmentDocument.status === ProcedureDocumentStatus.Deleted) {
            pushChange(originalDocument.type, {
                kind: "removed",
                name: documentName(originalDocument),
                description: originalDocument.description,
            });
            continue;
        }

        const updatedChange = buildUpdatedChange(
            originalDocument,
            amendmentDocument,
            translate,
        );

        if (updatedChange) {
            pushChange(amendmentDocument.type, updatedChange);
        }
    }

    const typeGroups: DocumentTypeGroupDiff[] = Object.values(
        ProcedureDocumentType,
    ).flatMap((type) => {
        const changes = changesByType.get(type);
        return changes
            ? [
                  {
                      typeLabel: translate(getProcedureDocumentTypeLabel(type)),
                      changes,
                  },
              ]
            : [];
    });

    return { hasChanges: typeGroups.length > 0, typeGroups };
}

function buildUpdatedChange(
    original: ProcedureDocumentComparisonItem,
    amendment: ProcedureDocumentComparisonItem,
    translate: Translator,
): DocumentUpdatedChange | null {
    const oldName = documentName(original);
    const newName = documentName(amendment);
    const descriptionChanged = original.description !== amendment.description;

    const originalActive = activeEntry(original);
    const amendmentActive = activeEntry(amendment);
    const versionChanged =
        originalActive?.documentId !== amendmentActive?.documentId;

    if (!descriptionChanged && !versionChanged) {
        return null;
    }

    return {
        kind: "updated",
        oldName,
        newName,
        oldDescription: original.description,
        newDescription: amendment.description,
        reuploadNoteLabel:
            versionChanged && oldName === newName && amendmentActive
                ? translate(
                      str.procedures.amendmentComparison.documents
                          .versionUploadedOn,
                      { date: formatDate(amendmentActive.createdAt) },
                  )
                : null,
    };
}
