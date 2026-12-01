import "server-only";

import {
    type ProcedureDocumentComparisonItem,
    procedureDocumentReadOnlyRepository,
} from "../../infrastructure/procedure-document-read-only-repository";

export function getProcedureDocumentsForAmendmentComparison(
    procedureId: string,
): Promise<ProcedureDocumentComparisonItem[]> {
    return procedureDocumentReadOnlyRepository.findAllForAmendmentComparison(
        procedureId,
    );
}
