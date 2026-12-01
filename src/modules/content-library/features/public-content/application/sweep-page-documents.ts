import "server-only";

import { documentService } from "@/building-blocks/document";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import {
    environmentVariableNames,
    getPositiveIntegerEnvironmentValue,
} from "@/building-blocks/infrastructure/environment";
import { logger } from "@/building-blocks/infrastructure/logging";
import { contentPageRepository } from "../infrastructure/content-page-repository";
import { cleanupUnreferencedPageDocuments } from "./cleanup-unreferenced-page-documents";

const defaultGraceHours = 24;

export type SweepPageDocumentsSummary = {
    readonly deletedDraftCount: number;
    readonly sweptLinkedPageCount: number;
};

// One tick handles both orphan cases: abandoned drafts (a ContentPage created
// when "Create Page" opened, never linked to a PublicContentItem because the
// user never saved) past the grace period are deleted along with every
// document scoped to them; every already-linked page is re-checked against
// its current content as a backstop, in case the immediate on-save cleanup
// was ever skipped or failed.
export async function sweepPageDocuments(): Promise<SweepPageDocumentsSummary> {
    const graceHours =
        getPositiveIntegerEnvironmentValue(
            environmentVariableNames.pageDocumentCleanupGraceHours,
        ) ?? defaultGraceHours;
    const cutoff = new Date(Date.now() - graceHours * 60 * 60 * 1000);

    const abandonedDrafts =
        await contentPageRepository.findUnlinkedOlderThan(cutoff);

    let deletedDraftCount = 0;

    for (const draft of abandonedDrafts) {
        let documentIds: string[];

        try {
            documentIds = await documentService.findIdsByScopeId(draft.id);
        } catch (error) {
            logger.error(
                error,
                "public-content.page.cleanup-draft-lookup-failed",
                { pageId: draft.id },
            );
            continue;
        }

        let deleted: boolean;

        try {
            // Deletes the draft row only if it is still unlinked at this
            // exact moment, so a page linked between the query above and
            // here survives with its documents intact. Its documents are
            // only deleted below, after this atomic check confirms the page
            // is gone for good.
            deleted = await executeInTransaction(() =>
                contentPageRepository.deleteIfUnlinked(draft.id),
            );
        } catch (error) {
            logger.error(
                error,
                "public-content.page.cleanup-draft-delete-failed",
                { pageId: draft.id },
            );
            continue;
        }

        if (!deleted) {
            continue;
        }

        deletedDraftCount++;

        for (const documentId of documentIds) {
            try {
                await documentService.deleteById(documentId);
            } catch (error) {
                logger.error(
                    error,
                    "public-content.page.cleanup-draft-document-failed",
                    { documentId, pageId: draft.id },
                );
            }
        }
    }

    const linkedPages = await contentPageRepository.findAllLinked();

    for (const page of linkedPages) {
        await cleanupUnreferencedPageDocuments({
            pageId: page.id,
            olderThan: cutoff,
        });
    }

    return {
        deletedDraftCount,
        sweptLinkedPageCount: linkedPages.length,
    };
}
