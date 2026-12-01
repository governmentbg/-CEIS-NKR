import "server-only";

import { procedureBatchReadOnlyRepository } from "../../infrastructure/procedure-batch-read-only-repository";

export function getProcedureBatchPublicationNumber(
    batchId: string,
): Promise<string | null> {
    return procedureBatchReadOnlyRepository.findPublicationNumberById(batchId);
}
