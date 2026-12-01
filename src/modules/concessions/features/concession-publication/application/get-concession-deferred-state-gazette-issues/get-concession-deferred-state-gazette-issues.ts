import "server-only";

import { ConcessionPublicationKind } from "../../domain/concession-publication-kind";
import { concessionPublicationReadOnlyRepository } from "../../infrastructure/concession-publication-read-only-repository";

export interface ConcessionDeferredStateGazetteIssue {
    readonly concessionPublicationId: string;
    readonly isAmendmentNotice: boolean;
    readonly publicationNumber: string | null;
    readonly deferredAt: Date;
}

export async function getConcessionDeferredStateGazetteIssues(
    concessionId: string,
): Promise<readonly ConcessionDeferredStateGazetteIssue[]> {
    const rows =
        await concessionPublicationReadOnlyRepository.findDeferredStateGazetteIssuesByConcessionId(
            concessionId,
        );

    return rows.map((row) => ({
        concessionPublicationId: row.id,
        isAmendmentNotice:
            row.kind === ConcessionPublicationKind.AmendmentNotice,
        publicationNumber: row.publicationNumber,
        deferredAt: row.stateGazetteIssueDeferredAt,
    }));
}
