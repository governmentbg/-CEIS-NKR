import { formatDate } from "@/building-blocks/application/format";
import {
    str,
    type Translator,
} from "@/building-blocks/application/localization";
import {
    type ConcessionDocumentComparisonItem,
    ConcessionDocumentStatus,
    ConcessionDocumentType,
    getConcessionDocumentTypeLabel,
} from "../../concession-documents";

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

export interface DiffConcessionDocumentsInput {
    readonly original: readonly ConcessionDocumentComparisonItem[];
    readonly amendment: readonly ConcessionDocumentComparisonItem[];
    readonly translate: Translator;
}

function activeEntry(document: ConcessionDocumentComparisonItem) {
    return document.entries.find((entry) => entry.isActive) ?? null;
}

function documentName(document: ConcessionDocumentComparisonItem): string {
    return activeEntry(document)?.documentName ?? "";
}

// Matched by the sourceConcessionDocumentId/sourceConcessionDocumentEntryId
// lineage the amendment copy carries — never by name, which a re-upload or a
// rename would make unreliable.
export function diffConcessionDocuments(
    input: DiffConcessionDocumentsInput,
): DocumentsDiff {
    const { original, amendment, translate } = input;
    const originalById = new Map(
        original.map((document) => [document.id, document]),
    );
    const changesByType = new Map<ConcessionDocumentType, DocumentChange[]>();

    const pushChange = (
        type: ConcessionDocumentType,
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
        if (amendmentDocument.sourceConcessionDocumentId === null) {
            // A document added and then deleted again within the same amendment
            // never reaches the original, so it is not a change to report.
            if (amendmentDocument.status === ConcessionDocumentStatus.Active) {
                pushChange(amendmentDocument.type, {
                    kind: "added",
                    name: documentName(amendmentDocument),
                    description: amendmentDocument.description,
                });
            }

            continue;
        }

        const originalDocument = originalById.get(
            amendmentDocument.sourceConcessionDocumentId,
        );

        if (!originalDocument) {
            continue;
        }

        if (amendmentDocument.status === ConcessionDocumentStatus.Deleted) {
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
        ConcessionDocumentType,
    ).flatMap((type) => {
        const changes = changesByType.get(type);

        return changes
            ? [
                  {
                      typeLabel: translate(
                          getConcessionDocumentTypeLabel(type),
                      ),
                      changes,
                  },
              ]
            : [];
    });

    return { hasChanges: typeGroups.length > 0, typeGroups };
}

function buildUpdatedChange(
    original: ConcessionDocumentComparisonItem,
    amendment: ConcessionDocumentComparisonItem,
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
                      str.concessions.amendmentComparison.documents
                          .versionUploadedOn,
                      { date: formatDate(amendmentActive.createdAt) },
                  )
                : null,
    };
}
