import "server-only";

import { type Result, success } from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import type { ConcessionDocument } from "../../domain/concession-document";
import { isTerminationConcessionDocumentType } from "../../domain/concession-document-type";
import { concessionDocumentRepository } from "../../infrastructure/concession-document-repository";

// Builds an unpersisted copy of each of the source concession's active documents,
// re-parented onto the amendment, each carrying a back-reference to the original
// it was copied from. Reads and domain construction only — no writes — so a copy
// Result failure leaves nothing to undo. The caller builds the copies under the
// original's row lock and persists them together with the amendment row in the
// same transaction via `saveConcessionDocuments`.
//
// Termination documents are not copied. An OPEN concession may already hold them
// without being terminated, and copying one into a context whose write guard
// would refuse it produces a document that cannot be edited where it sits and
// that the merge would then have to decide how to re-parent. They stay on the
// original, outside the amendment lifecycle entirely.
export async function buildAmendmentConcessionDocumentCopies({
    sourceConcessionId,
    amendmentConcessionId,
}: {
    sourceConcessionId: string;
    amendmentConcessionId: string;
}): Promise<Result<{ documents: ConcessionDocument[] }>> {
    const sources =
        await concessionDocumentRepository.findAllActiveByConcessionId(
            sourceConcessionId,
        );

    const documents: ConcessionDocument[] = [];
    for (const source of sources) {
        if (isTerminationConcessionDocumentType(source.type)) {
            continue;
        }

        const copyResult = source.copyForAmendment(amendmentConcessionId);
        if (!copyResult.isSuccess) {
            return copyResult;
        }
        documents.push(copyResult.value);
    }

    return success({ documents });
}

// Persists the given documents (root row + their added entries). Runs inside a
// transaction; a caller that already opened one reuses it, keeping the writes
// atomic with the caller's own writes.
export async function saveConcessionDocuments(
    documents: readonly ConcessionDocument[],
): Promise<void> {
    await executeInTransaction(async () => {
        for (const document of documents) {
            await concessionDocumentRepository.save(document);
        }
    });
}
