import "server-only";

import { type Result, success } from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import type { ProcedureDocument } from "../../domain/procedure-document";
import { procedureDocumentRepository } from "../../infrastructure/procedure-document-repository";

// Builds an unpersisted copy of each of the source procedure's active documents,
// re-parented onto the amendment, each carrying a back-reference to the original
// it was copied from. Reads and domain construction only — no writes — so a copy
// Result failure surfaces before the caller opens its transaction, mirroring the
// load/validate-before-writes split used across the procedure feature. The
// caller persists the returned copies together with the amendment row in one
// transaction via `saveProcedureDocuments`.
export async function buildAmendmentProcedureDocumentCopies({
    sourceProcedureId,
    amendmentProcedureId,
}: {
    sourceProcedureId: string;
    amendmentProcedureId: string;
}): Promise<Result<{ documents: ProcedureDocument[] }>> {
    const sources =
        await procedureDocumentRepository.findAllActiveByProcedureId(
            sourceProcedureId,
        );

    const documents: ProcedureDocument[] = [];
    for (const source of sources) {
        const copyResult = source.copyForAmendment(amendmentProcedureId);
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
export async function saveProcedureDocuments(
    documents: readonly ProcedureDocument[],
): Promise<void> {
    await executeInTransaction(async () => {
        for (const document of documents) {
            await procedureDocumentRepository.save(document);
        }
    });
}
