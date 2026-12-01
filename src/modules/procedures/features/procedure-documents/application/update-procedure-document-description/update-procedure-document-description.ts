import "server-only";

import { type Result, success } from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import type { Procedure } from "../../../procedure";
import type { ProcedureDocument } from "../../domain/procedure-document";
import { procedureDocumentRepository } from "../../infrastructure/procedure-document-repository";
import { ensureExistingProcedureDocumentsEditable } from "../ensure-procedure-documents-editable/ensure-procedure-documents-editable";

export interface UpdateProcedureDocumentDescriptionUseCaseInput {
    readonly procedure: Procedure;
    readonly procedureDocument: ProcedureDocument;
    readonly description: string;
}

export async function updateProcedureDocumentDescription({
    procedure,
    procedureDocument,
    description,
}: UpdateProcedureDocumentDescriptionUseCaseInput): Promise<Result> {
    const editableResult =
        await ensureExistingProcedureDocumentsEditable(procedure);
    if (!editableResult.isSuccess) {
        return editableResult;
    }

    const updateResult = procedureDocument.updateDescription(description);
    if (!updateResult.isSuccess) {
        return updateResult;
    }

    await executeInTransaction(() =>
        procedureDocumentRepository.save(procedureDocument),
    );

    return success();
}
