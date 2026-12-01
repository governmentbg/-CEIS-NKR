import "server-only";

import {
    documentService,
    type ZipDownloadEntry,
} from "@/building-blocks/document";

// Marks a notice rendered from a form still being authored. Those bytes
// re-serialize the notice to render it, which mints identifiers the publisher
// never issued, so the file must not read as the published notice. A snapshot
// that references an already published notice keeps its own name.
const previewFileNamePrefix = "Преглед - ";

export interface DecisionArchivePublication {
    readonly documentId: string;
    readonly fileName: string;
    // Whether the bytes were rendered for this version rather than referenced
    // from an already published notice.
    readonly isPreview: boolean;
}

export interface DecisionDownloadArchive {
    readonly fileName: string;
    readonly entries: readonly ZipDownloadEntry[];
}

// The archive a decision download answers with: the decision document, and the
// publication as it stood when that version was produced. Versions generated
// before snapshots existed carry only the decision — the download keeps one
// shape whatever it contains.
export function buildDecisionArchive(
    decisionFileName: string,
    decisionDocumentId: string,
    publication: DecisionArchivePublication | null,
): DecisionDownloadArchive {
    const entries: ZipDownloadEntry[] = [
        {
            type: "file",
            documentId: decisionDocumentId,
            relativePath: decisionFileName,
        },
    ];

    if (publication) {
        entries.push({
            type: "file",
            documentId: publication.documentId,
            relativePath: publication.isPreview
                ? `${previewFileNamePrefix}${publication.fileName}`
                : publication.fileName,
        });
    }

    return {
        fileName: `${decisionFileName.replace(/\.pdf$/i, "")}.zip`,
        entries,
    };
}

export interface DecisionDownloadArchiveInput {
    readonly decisionFileName: string;
    readonly decisionDocumentId: string;
    readonly publicationDocumentId: string | null;
    // The decision the snapshot belongs to. A snapshot rendered for this version
    // was uploaded under the decision's scope; a referenced published notice was
    // not, which is how the preview marking follows how the bytes were produced
    // rather than the procedure's threshold.
    readonly decisionScopeId: string;
}

export async function buildDecisionDownloadArchive(
    input: DecisionDownloadArchiveInput,
): Promise<DecisionDownloadArchive> {
    return buildDecisionArchive(
        input.decisionFileName,
        input.decisionDocumentId,
        await resolvePublicationEntry(
            input.publicationDocumentId,
            input.decisionScopeId,
        ),
    );
}

async function resolvePublicationEntry(
    publicationDocumentId: string | null,
    decisionScopeId: string,
): Promise<DecisionArchivePublication | null> {
    if (!publicationDocumentId) {
        return null;
    }

    const publication = await documentService.findNameAndScopeById(
        publicationDocumentId,
    );

    // A reference that no longer resolves is dropped rather than named from a
    // fallback: the entry would point at a document the zip stream cannot open,
    // which would take the decision itself down with it.
    if (!publication) {
        return null;
    }

    return {
        documentId: publicationDocumentId,
        fileName: publication.name,
        isPreview: publication.scopeId === decisionScopeId,
    };
}
