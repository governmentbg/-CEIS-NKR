import "server-only";

import type { Procedure } from "../../../procedure";
import type { CorrigendumNoticeDocumentationChanges } from "../../documents/procedure-corrigendum-notice-view-model";
import { procedurePublicationReadOnlyRepository } from "../../infrastructure/procedure-publication-read-only-repository";

export interface CorrigendumDecisionReference {
    readonly amendmentDecisionId: string | null;
}

// The Раздел V data of the decision that ordered the corrigendum. Apply-back
// stamps the decision on the corrigendum; until then the corrigendum still
// belongs to its amendment, whose only decision it is.
export async function findCorrigendumNoticeDocumentation(
    procedure: Procedure,
    corrigendum: CorrigendumDecisionReference,
): Promise<CorrigendumNoticeDocumentationChanges | null> {
    if (corrigendum.amendmentDecisionId !== null) {
        return procedurePublicationReadOnlyRepository.findCorrigendumDecisionDocumentationById(
            corrigendum.amendmentDecisionId,
        );
    }

    return procedure.isAmendment
        ? procedurePublicationReadOnlyRepository.findCorrigendumDecisionDocumentationByProcedureId(
              procedure.id,
          )
        : null;
}
