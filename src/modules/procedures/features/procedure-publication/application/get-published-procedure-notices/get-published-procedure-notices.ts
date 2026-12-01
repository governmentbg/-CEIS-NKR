import "server-only";

import { ProcedurePublicationKind } from "../../domain/procedure-publication-kind";
import { procedurePublicationReadOnlyRepository } from "../../infrastructure/procedure-publication-read-only-repository";

export interface PublishedProcedureNotice {
    readonly publicationNumber: string | null;
    readonly publishedAt: Date;
}

export interface PublishedProcedureNotices {
    readonly openingNotice: PublishedProcedureNotice | null;
    readonly correctionNotices: readonly PublishedProcedureNotice[];
}

export async function getPublishedProcedureNotices(
    procedureId: string,
): Promise<PublishedProcedureNotices> {
    const publications =
        await procedurePublicationReadOnlyRepository.findPublishedByProcedureId(
            procedureId,
        );

    return {
        openingNotice:
            publications.find(
                (publication) =>
                    publication.kind ===
                    ProcedurePublicationKind.ConcessionNotice,
            ) ?? null,
        correctionNotices: publications.filter(
            (publication) =>
                publication.kind === ProcedurePublicationKind.Corrigendum,
        ),
    };
}
