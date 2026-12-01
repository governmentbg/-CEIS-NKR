import "server-only";

import { documentService } from "@/building-blocks/document";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { procedureDocumentRepository } from "../../infrastructure/procedure-document-repository";

// Deletes every document (and its entries) a procedure owns, then reclaims the
// blobs left without a referencing entry - the versions uploaded to that
// procedure, which nothing points at once it is gone. Runs inside a
// transaction; a caller that already opened one reuses it, keeping the deletes
// atomic with the procedure-row deletion.
export async function deleteProcedureDocuments(
    procedureId: string,
): Promise<void> {
    await executeInTransaction(async () => {
        const unreferencedDocumentIds =
            await procedureDocumentRepository.deleteByProcedureId(procedureId);

        for (const documentId of unreferencedDocumentIds) {
            await documentService.deleteById(documentId);
        }
    });
}
