import "server-only";

import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import {
    enqueuePublicationFormDocument,
    publicationFormReadOnlyRepository,
} from "@/building-blocks/publication-forms-shared";
import { ConcessionPublicationFormKey } from "../../domain/concession-publication-form-key";
import { concessionPublicationReadOnlyRepository } from "../../infrastructure/concession-publication-read-only-repository";
import { concessionPublicationFormTitleKeyword } from "../concession-publication-form-title-keyword";

// Each scheduled document costs one external render, so a sweep schedules at
// most this many; the rest wait for the next run.
const maxDocumentsPerSweep = 100;

const candidatePageSize = 100;

// The forms this module announces its notices on. The shared work list carries
// every module's forms and no link back to one, so this is what narrows it to
// this module's own before the page limit applies — without it a sweep spends
// its whole page budget on another module's backlog and, restarting from the
// first page every run, never reaches its own forms behind that backlog.
// `resolveConcessionPublicationFormKey` is typed to this enum, so it is the
// complete set of keys a concession notice can carry.
const concessionPublicationFormKeys = Object.values(
    ConcessionPublicationFormKey,
);

// Every candidate page is now this module's, so a page yields no work only for a
// form that carries one of these keys and no concession publication owns — the
// orphan of a create that failed part-way. Paging continues past such a page, up
// to this many, and the rest wait for the next run: an unbounded walk would let
// one sweep read the whole table.
const maxCandidatePages = 10;

export interface ScheduleMissingConcessionNoticeDocumentsSummary {
    readonly examinedCandidates: number;
    readonly scheduled: number;
}

// The backstop behind the publication transition: a published notice whose
// document job exhausted its retries, or which was published before documents
// were kept at all, is scheduled again here. The public detail page links the
// notice document, so a notice that never acquired one is a dead download until
// this runs.
//
// It enqueues the document job rather than re-emitting the publication event —
// other handlers react to that event by opening the concession and folding an
// amendment back into the concession in force, and replaying those against a
// concession that has since moved on would be destructive.
//
// The work list excludes forms with no published attempt: there is nothing to
// render such a notice from, so scheduling one would fail on every sweep.
export async function scheduleMissingConcessionNoticeDocuments(): Promise<ScheduleMissingConcessionNoticeDocumentsSummary> {
    let examinedCandidates = 0;
    let scheduled = 0;
    let afterPublicationFormId: string | undefined;

    for (let page = 0; page < maxCandidatePages; page++) {
        const publicationFormIds =
            await publicationFormReadOnlyRepository.findPublishedIdsMissingExportedDocument(
                concessionPublicationFormKeys,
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
            await concessionPublicationReadOnlyRepository.findManyByPublicationFormIds(
                publicationFormIds,
            );

        for (const publication of publications) {
            if (scheduled >= maxDocumentsPerSweep) {
                break;
            }

            await executeInTransaction(() =>
                enqueuePublicationFormDocument({
                    publicationFormId: publication.publicationFormId,
                    titleKeyword: concessionPublicationFormTitleKeyword(
                        publication.formKey,
                    ),
                }),
            );

            scheduled++;
        }

        if (
            scheduled >= maxDocumentsPerSweep ||
            publicationFormIds.length < candidatePageSize
        ) {
            break;
        }
    }

    return { examinedCandidates, scheduled };
}
