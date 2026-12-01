import { IconDownload } from "@tabler/icons-react";

import { formatDate } from "@/building-blocks/application/format";
import {
    str,
    type Translator,
} from "@/building-blocks/application/localization";
import { FileTypeIcon } from "@/components/common/file-type-icon";
import { NkrMessage } from "@/components/common/nkr-message";
import { Button } from "@/components/ui/button";
import {
    type PublicProcedureDocumentType,
    publicProcedureDocumentTypeOrder,
} from "../domain/public-procedure-detail-query";
import type { PublicProcedureDocument } from "../infrastructure/models/public-procedure-detail-read-models";
import { publicProcedureDocumentTypeKeywords } from "./public-procedure-detail-labels";
import { PublicProcedureDetailSection } from "./public-procedure-detail-section";
import { PublicProcedureDocumentVersionsDialog } from "./public-procedure-document-versions-dialog";
import { buildProcedureDocumentDownloadHref } from "./public-procedure-download-links";

type DocumentSection = {
    readonly type: PublicProcedureDocumentType;
    readonly documents: readonly PublicProcedureDocument[];
};

/**
 * Only types that actually carry a public document get a section: which
 * documents a concedent still owes is workspace state, and the public view must
 * not report it.
 */
function toDocumentSections(
    documents: readonly PublicProcedureDocument[],
): readonly DocumentSection[] {
    return publicProcedureDocumentTypeOrder.flatMap((type) => {
        const documentsOfType = documents.filter(
            (document) => document.type === type,
        );

        return documentsOfType.length === 0
            ? []
            : [{ type, documents: documentsOfType }];
    });
}

function DocumentCard({
    document,
    t,
}: {
    readonly document: PublicProcedureDocument;
    readonly t: Translator;
}) {
    const labels = str.procedures.publicDetail.documents;
    // Newest first, so the head of the list is the version in force.
    const currentVersion = document.versions[0];

    if (!currentVersion) {
        return null;
    }

    return (
        <li className="flex flex-wrap items-start justify-between gap-4 rounded-lg border border-blacks-200 p-3">
            <div className="grid min-w-0 gap-1">
                {document.description === "" ? null : (
                    <span className="text-blacks-700 text-sm">
                        {document.description}
                    </span>
                )}
                <span className="flex min-w-0 items-center gap-2">
                    <FileTypeIcon fileName={currentVersion.documentName} />
                    <span className="min-w-0 truncate font-medium text-blue-900 text-sm">
                        {currentVersion.documentName}
                    </span>
                </span>
                <span className="text-muted-foreground text-xs">
                    {t(labels.publishedAt)}:{" "}
                    {formatDate(currentVersion.publishedAt)}
                </span>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
                {document.versions.length > 1 && (
                    <PublicProcedureDocumentVersionsDialog
                        procedureDocumentId={document.id}
                        versions={document.versions}
                    />
                )}
                <Button
                    emphasis="secondary"
                    nativeButton={false}
                    render={
                        <a
                            href={buildProcedureDocumentDownloadHref(
                                document.id,
                                currentVersion.entryId,
                            )}
                        >
                            <IconDownload />
                            {t(labels.download)}
                        </a>
                    }
                    size="sm"
                />
            </div>
        </li>
    );
}

export function PublicProcedureDocumentsSection({
    documents,
    t,
}: {
    readonly documents: readonly PublicProcedureDocument[];
    readonly t: Translator;
}) {
    const labels = str.procedures.publicDetail.documents;
    const sections = toDocumentSections(documents);

    return (
        <PublicProcedureDetailSection id="documents" title={t(labels.title)}>
            {sections.length === 0 ? (
                <NkrMessage description={labels.empty} />
            ) : (
                sections.map((section) => (
                    <div className="grid gap-2" key={section.type}>
                        <h3 className="font-medium text-base text-foreground">
                            {t(
                                publicProcedureDocumentTypeKeywords[
                                    section.type
                                ],
                            )}
                        </h3>
                        <ul className="grid gap-2">
                            {section.documents.map((document) => (
                                <DocumentCard
                                    document={document}
                                    key={document.id}
                                    t={t}
                                />
                            ))}
                        </ul>
                    </div>
                ))
            )}
        </PublicProcedureDetailSection>
    );
}
