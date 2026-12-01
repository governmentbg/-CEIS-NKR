import "server-only";

import {
    type ConcessionDocumentListItem,
    concessionDocumentReadOnlyRepository,
} from "../../infrastructure/concession-document-read-only-repository";

export function getConcessionDocuments(
    concessionId: string,
    options?: { readonly onlyPublic?: boolean },
): Promise<ConcessionDocumentListItem[]> {
    return concessionDocumentReadOnlyRepository.findActiveByConcessionId(
        concessionId,
        options,
    );
}
