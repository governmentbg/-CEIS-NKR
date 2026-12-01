import "server-only";

import {
    type ConcessionDocumentComparisonItem,
    concessionDocumentReadOnlyRepository,
} from "../../infrastructure/concession-document-read-only-repository";

export function getConcessionDocumentsForAmendmentComparison(
    concessionId: string,
): Promise<ConcessionDocumentComparisonItem[]> {
    return concessionDocumentReadOnlyRepository.findAllForAmendmentComparison(
        concessionId,
    );
}
