import "server-only";

import {
    type ProcedureDocumentListItem,
    procedureDocumentReadOnlyRepository,
} from "../../infrastructure/procedure-document-read-only-repository";

export function getProcedureDocuments(
    procedureId: string,
    options?: { readonly onlyPublic?: boolean },
): Promise<ProcedureDocumentListItem[]> {
    return procedureDocumentReadOnlyRepository.findActiveByProcedureId(
        procedureId,
        options,
    );
}
