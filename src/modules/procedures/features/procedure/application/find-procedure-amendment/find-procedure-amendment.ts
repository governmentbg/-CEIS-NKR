import "server-only";

import { procedureRepository } from "../../infrastructure/procedure-repository";

export async function findProcedureAmendmentId(
    originalProcedureId: string,
): Promise<string | null> {
    const amendment =
        await procedureRepository.findAmendmentByOriginalId(
            originalProcedureId,
        );

    return amendment?.id ?? null;
}
