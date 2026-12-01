import "server-only";

import { documentService } from "@/building-blocks/document";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { amendmentDecisionRepository } from "../../infrastructure/amendment-decision-repository";

// Removes a procedure's amendment-decision together with every blob it owns:
// the generated decision PDFs (including the archived ones each regenerate
// leaves behind), the countersigned upload, and any file uploaded for signing
// that was never attached. All of them carry the decision id as their scope, so
// they are resolved before the decision - the only thing that ties them to
// anything - is gone. Runs inside a transaction; a caller that already opened
// one reuses it, keeping the deletes atomic with the amendment-row deletion.
export async function deleteAmendmentDecision(
    procedureId: string,
): Promise<void> {
    await executeInTransaction(async () => {
        const amendmentDecision =
            await amendmentDecisionRepository.findByProcedureId(procedureId);

        if (!amendmentDecision) {
            return;
        }

        const documentIds = await documentService.findIdsByScopeId(
            amendmentDecision.id,
        );

        await amendmentDecisionRepository.deleteById(amendmentDecision.id);

        for (const documentId of documentIds) {
            await documentService.deleteById(documentId);
        }
    });
}
