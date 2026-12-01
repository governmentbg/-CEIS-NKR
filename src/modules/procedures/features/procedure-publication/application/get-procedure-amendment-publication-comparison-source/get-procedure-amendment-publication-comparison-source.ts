import "server-only";

import type { PublicationFormAnswers } from "@/building-blocks/publication-forms-shared";
import { publicationFormReadOnlyRepository } from "@/building-blocks/publication-forms-shared";
import { procedurePublicationReadOnlyRepository } from "../../infrastructure/procedure-publication-read-only-repository";
import { procedurePublicationRepository } from "../../infrastructure/procedure-publication-repository";

export interface ProcedureAmendmentPublicationComparisonSource {
    /** The original's last published notice/corrigendum answers; null if it was never published. */
    readonly originalAnswers: PublicationFormAnswers | null;
    /** The amendment's current corrigendum draft answers; null until the amendment creates one. */
    readonly amendmentAnswers: PublicationFormAnswers | null;
}

export async function getProcedureAmendmentPublicationComparisonSource({
    originalProcedureId,
    amendmentProcedureId,
}: {
    readonly originalProcedureId: string;
    readonly amendmentProcedureId: string;
}): Promise<ProcedureAmendmentPublicationComparisonSource> {
    const [originalLink, amendmentCorrigendum] = await Promise.all([
        procedurePublicationReadOnlyRepository.findLatestPublishedPublication(
            originalProcedureId,
        ),
        procedurePublicationRepository.findCorrigendumByProcedureId(
            amendmentProcedureId,
        ),
    ]);

    const [originalForm, amendmentForm] = await Promise.all([
        originalLink
            ? publicationFormReadOnlyRepository.findById(
                  originalLink.publicationFormId,
              )
            : null,
        amendmentCorrigendum
            ? publicationFormReadOnlyRepository.findById(
                  amendmentCorrigendum.publicationFormId,
              )
            : null,
    ]);

    return {
        originalAnswers: originalForm?.answers ?? null,
        amendmentAnswers: amendmentForm?.answers ?? null,
    };
}
