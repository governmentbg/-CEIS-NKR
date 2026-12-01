import "server-only";

import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import {
    BgPublicationFormKey,
    enqueuePublicationFormDocument,
    publicationFormReadOnlyRepository,
} from "@/building-blocks/publication-forms-shared";
import { concessionExecutionInfoReadOnlyRepository } from "../../infrastructure/concession-execution-info-read-only-repository";
import { concessionExecutionInfoDocumentTitle } from "../concession-execution-info-document-title";

// Each scheduled document costs one render, so a sweep schedules at most this
// many; the rest wait for the next run.
const maxDocumentsPerSweep = 100;

const candidatePageSize = 100;

// Paging continues past a page that yields no work — a form carrying this key
// that no report owns, the orphan of a create that failed part-way — up to this
// many pages, so one sweep cannot read the whole table.
const maxCandidatePages = 10;

const executionInfoFormKeys = [BgPublicationFormKey.ConcessionExecutionInfo];

export interface ScheduleMissingConcessionExecutionInfoDocumentsSummary {
    readonly examinedCandidates: number;
    readonly scheduled: number;
}

// The backstop behind the publication transition: a published report whose
// document job exhausted its retries is scheduled again here, titled by its
// year and concession. The shared work list carries every module's forms, so it is narrowed to
// this feature's one key before the page limit applies.
export async function scheduleMissingConcessionExecutionInfoDocuments(): Promise<ScheduleMissingConcessionExecutionInfoDocumentsSummary> {
    let examinedCandidates = 0;
    let scheduled = 0;
    let afterPublicationFormId: string | undefined;

    for (let page = 0; page < maxCandidatePages; page++) {
        const publicationFormIds =
            await publicationFormReadOnlyRepository.findPublishedIdsMissingExportedDocument(
                executionInfoFormKeys,
                candidatePageSize,
                afterPublicationFormId,
            );

        if (publicationFormIds.length === 0) {
            break;
        }

        examinedCandidates += publicationFormIds.length;
        afterPublicationFormId =
            publicationFormIds[publicationFormIds.length - 1];

        const reports =
            await concessionExecutionInfoReadOnlyRepository.findManyByPublicationFormIds(
                publicationFormIds,
            );

        for (const report of reports) {
            if (scheduled >= maxDocumentsPerSweep) {
                break;
            }

            await executeInTransaction(() =>
                enqueuePublicationFormDocument({
                    publicationFormId: report.publicationFormId,
                    ...concessionExecutionInfoDocumentTitle(report),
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
