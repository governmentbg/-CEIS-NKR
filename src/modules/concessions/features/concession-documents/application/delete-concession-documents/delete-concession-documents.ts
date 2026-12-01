import "server-only";

import { documentService } from "@/building-blocks/document";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { concessionDocumentRepository } from "../../infrastructure/concession-document-repository";

// Deletes every document (and its entries) a concession owns, then reclaims the
// blobs left without a referencing entry — the versions uploaded to that
// concession, which nothing points at once it is gone. Runs inside a
// transaction; a caller that already opened one reuses it, keeping the deletes
// atomic with the concession-row deletion.
export async function deleteConcessionDocuments(
    concessionId: string,
): Promise<void> {
    await executeInTransaction(async () => {
        const unreferencedDocumentIds =
            await concessionDocumentRepository.deleteByConcessionId(
                concessionId,
            );

        for (const documentId of unreferencedDocumentIds) {
            await documentService.deleteById(documentId);
        }
    });
}
