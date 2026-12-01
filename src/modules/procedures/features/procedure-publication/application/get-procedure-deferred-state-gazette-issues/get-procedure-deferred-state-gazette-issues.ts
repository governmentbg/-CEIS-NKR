import "server-only";

import { ProcedurePublicationKind } from "../../domain/procedure-publication-kind";
import { procedurePublicationReadOnlyRepository } from "../../infrastructure/procedure-publication-read-only-repository";

export interface ProcedureDeferredStateGazetteIssue {
    readonly procedurePublicationId: string;
    readonly isCorrigendum: boolean;
    readonly publicationNumber: string | null;
    readonly deferredAt: Date;
}

export async function getProcedureDeferredStateGazetteIssues(
    procedureId: string,
): Promise<readonly ProcedureDeferredStateGazetteIssue[]> {
    const rows =
        await procedurePublicationReadOnlyRepository.findDeferredStateGazetteIssuesByProcedureId(
            procedureId,
        );

    return rows.map((row) => ({
        procedurePublicationId: row.id,
        isCorrigendum: row.kind === ProcedurePublicationKind.Corrigendum,
        publicationNumber: row.publicationNumber,
        deferredAt: row.stateGazetteIssueDeferredAt,
    }));
}
