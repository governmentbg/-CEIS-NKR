import "server-only";

import { documentService } from "@/building-blocks/document";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { openingDecisionDocumentRepository } from "../../infrastructure/opening-decision-document-repository";
import { openingDecisionRepository } from "../../infrastructure/opening-decision-repository";

// Every procedure gets an opening decision at creation (`createProcedureUseCase`),
// draft or not, so a hard-deleted procedure's row is always FK-restricted by
// one. Clears it and its generated documents (and the blobs left unreferenced
// once they are gone) so the procedure row can then be removed. A no-op if the
// procedure somehow carries none.
export async function deleteProcedureOpeningDecision(
    procedureId: string,
): Promise<void> {
    const openingDecision =
        await openingDecisionRepository.findByProcedureId(procedureId);
    if (!openingDecision) {
        return;
    }

    await executeInTransaction(async () => {
        const documentIds =
            await openingDecisionDocumentRepository.deleteByOpeningDecisionId(
                openingDecision.id,
            );
        await openingDecisionRepository.deleteByProcedureId(procedureId);

        const generatedDocumentIds =
            openingDecision.signedOpeningDecisionDocumentId
                ? [
                      ...documentIds,
                      openingDecision.signedOpeningDecisionDocumentId,
                  ]
                : documentIds;

        for (const documentId of generatedDocumentIds) {
            await documentService.deleteById(documentId);
        }
    });
}
