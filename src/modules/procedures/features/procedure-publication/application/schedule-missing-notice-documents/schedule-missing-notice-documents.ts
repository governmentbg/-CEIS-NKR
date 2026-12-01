import "server-only";

import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { logger } from "@/building-blocks/infrastructure/logging";
import {
    BgPublicationFormKey,
    enqueuePublicationFormDocument,
    publicationFormReadOnlyRepository,
} from "@/building-blocks/publication-forms-shared";
import { procedurePublicationFormKeys } from "../../domain/procedure-publication";
import { procedurePublicationReadOnlyRepository } from "../../infrastructure/procedure-publication-read-only-repository";
import { enqueueProcedureCorrigendumNoticeDocument } from "../procedure-corrigendum-notice/procedure-corrigendum-notice-document-job";
import { publicationFormDocumentTitleKeyword } from "../publication-form-title-keyword";

// Each scheduled document costs one external render, so a sweep schedules at
// most this many; the rest wait for the next run.
const maxDocumentsPerSweep = 100;

// Kept back from the notice documents, which are scheduled first, so a standing
// backlog of them cannot leave no room for correction notices in any sweep.
const reservedCorrigendumNoticesPerSweep = 20;

const candidatePageSize = 100;

const maxLoggedUnpairedCorrigenda = 100;

// Every candidate page is narrowed to this module's own forms by
// `procedurePublicationFormKeys`, so a page yields no work only for a form that
// carries one of those keys and no procedure publication owns — the orphan of a
// create that failed part-way. Paging continues past such a page, up to this
// many, and the rest wait for the next run: an unbounded walk would let one
// sweep read the whole table.
const maxCandidatePages = 10;

export interface ScheduleMissingNoticeDocumentsSummary {
    readonly examinedCandidates: number;
    readonly scheduled: number;
}

// The backstop behind the publication transition: a published notice whose
// document job exhausted its retries, or which was published before documents
// were kept at all, is scheduled again here.
//
// It enqueues the document job rather than re-emitting the publication event —
// other handlers react to that event by opening offer submissions and folding
// corrigenda back into their procedure, and replaying those against a procedure
// that has since moved on would be destructive.
//
// The work list excludes forms with no published attempt: there is nothing to
// render such a notice from, so scheduling one would fail on every sweep.
export async function scheduleMissingNoticeDocuments(): Promise<ScheduleMissingNoticeDocumentsSummary> {
    const notices = await scheduleMissingPublicationFormDocuments(
        maxDocumentsPerSweep - reservedCorrigendumNoticesPerSweep,
    );
    const corrigendumNotices = await scheduleMissingCorrigendumNoticeDocuments(
        maxDocumentsPerSweep - notices.scheduled,
    );

    return {
        examinedCandidates:
            notices.examinedCandidates + corrigendumNotices.examinedCandidates,
        scheduled: notices.scheduled + corrigendumNotices.scheduled,
    };
}

async function scheduleMissingPublicationFormDocuments(
    budget: number,
): Promise<ScheduleMissingNoticeDocumentsSummary> {
    let examinedCandidates = 0;
    let scheduled = 0;
    let afterPublicationFormId: string | undefined;

    for (let page = 0; page < maxCandidatePages; page++) {
        const publicationFormIds =
            await publicationFormReadOnlyRepository.findPublishedIdsMissingExportedDocument(
                procedurePublicationFormKeys,
                candidatePageSize,
                afterPublicationFormId,
            );

        if (publicationFormIds.length === 0) {
            break;
        }

        examinedCandidates += publicationFormIds.length;
        afterPublicationFormId =
            publicationFormIds[publicationFormIds.length - 1];

        const publications =
            await procedurePublicationReadOnlyRepository.findManyByPublicationFormIds(
                publicationFormIds,
            );

        for (const publication of publications) {
            if (scheduled >= budget) {
                break;
            }

            await executeInTransaction(() =>
                enqueuePublicationFormDocument({
                    publicationFormId: publication.publicationFormId,
                    titleKeyword: publicationFormDocumentTitleKeyword(
                        publication.formKey,
                        publication.kind,
                    ),
                }),
            );

            scheduled++;
        }

        if (
            scheduled >= budget ||
            publicationFormIds.length < candidatePageSize
        ) {
            break;
        }
    }

    return { examinedCandidates, scheduled };
}

// The below-threshold correction notice of every published corrigendum that
// has none (docs/adr/0036-bg-procedure-corrigendum-notice-document.md). A
// corrigendum already on its original with no decision linked would render
// without its Раздел V, so it is never scheduled and is reported for pairing by
// hand.
async function scheduleMissingCorrigendumNoticeDocuments(
    budget: number,
): Promise<ScheduleMissingNoticeDocumentsSummary> {
    const [procedurePublicationIds, unpairedProcedurePublicationIds] =
        await Promise.all([
            budget > 0
                ? procedurePublicationReadOnlyRepository.findPublishedCorrigendaMissingCorrigendumNotice(
                      BgPublicationFormKey.ProcedureOpeningNotice,
                      budget,
                  )
                : [],
            findUnpairedCorrigendaToReport(),
        ]);

    for (const procedurePublicationId of procedurePublicationIds) {
        await executeInTransaction(() =>
            enqueueProcedureCorrigendumNoticeDocument({
                procedurePublicationId,
            }),
        );
    }

    if (unpairedProcedurePublicationIds.length > 0) {
        logger.warn("procedures.corrigendum-notice.unpaired-corrigenda", {
            procedurePublicationIds: unpairedProcedurePublicationIds.join(","),
        });
    }

    return {
        examinedCandidates:
            procedurePublicationIds.length +
            unpairedProcedurePublicationIds.length,
        scheduled: procedurePublicationIds.length,
    };
}

// Only a diagnostic, so its failure is logged on its own instead of stopping
// the renderable corrigenda from being scheduled.
async function findUnpairedCorrigendaToReport(): Promise<string[]> {
    try {
        return await procedurePublicationReadOnlyRepository.findUnpairedCorrigendaMissingCorrigendumNotice(
            BgPublicationFormKey.ProcedureOpeningNotice,
            maxLoggedUnpairedCorrigenda,
        );
    } catch (error) {
        logger.error(
            error,
            "procedures.corrigendum-notice.unpaired-corrigenda-check-failed",
        );

        return [];
    }
}
