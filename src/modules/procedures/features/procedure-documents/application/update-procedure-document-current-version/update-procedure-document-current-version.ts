import "server-only";

import { type Result, success } from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import type { Procedure } from "../../../procedure";
import type { ProcedureDocument } from "../../domain/procedure-document";
import { procedureDocumentRepository } from "../../infrastructure/procedure-document-repository";
import { ensureExistingProcedureDocumentsEditable } from "../ensure-procedure-documents-editable/ensure-procedure-documents-editable";

export interface UpdateProcedureDocumentCurrentVersionUseCaseInput {
    readonly procedure: Procedure;
    readonly procedureDocument: ProcedureDocument;
    readonly documentId: string;
}

export async function updateProcedureDocumentCurrentVersion({
    procedure,
    procedureDocument,
    documentId,
}: UpdateProcedureDocumentCurrentVersionUseCaseInput): Promise<Result> {
    const editableResult =
        await ensureExistingProcedureDocumentsEditable(procedure);
    if (!editableResult.isSuccess) {
        return editableResult;
    }

    const versionResult = procedureDocument.addVersion(documentId);
    if (!versionResult.isSuccess) {
        return versionResult;
    }

    await executeInTransaction(() =>
        procedureDocumentRepository.save(procedureDocument),
    );

    return success();
}
