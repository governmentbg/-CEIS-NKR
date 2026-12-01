import "server-only";

import { procedurePublicationReadOnlyRepository } from "../../infrastructure/procedure-publication-read-only-repository";

export async function getProcedurePublicationProcedureId(
    procedurePublicationId: string,
): Promise<string | null> {
    const link = await procedurePublicationReadOnlyRepository.findById(
        procedurePublicationId,
    );

    return link?.procedureId ?? null;
}
