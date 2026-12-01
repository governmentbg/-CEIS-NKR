import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import type { Procedure } from "../../../procedure";
import type { ProcedureDocument } from "../../domain/procedure-document";
import { getProcedureDocumentTypeConfig } from "../../domain/procedure-document-type";
import { procedureDocumentRepository } from "../../infrastructure/procedure-document-repository";
import { ensureExistingProcedureDocumentsEditable } from "../ensure-procedure-documents-editable/ensure-procedure-documents-editable";

export interface UpdateProcedureDocumentStatusUseCaseInput {
    readonly procedure: Procedure;
    readonly procedureDocument: ProcedureDocument;
}

export async function updateProcedureDocumentStatus({
    procedure,
    procedureDocument,
}: UpdateProcedureDocumentStatusUseCaseInput): Promise<Result> {
    const editableResult =
        await ensureExistingProcedureDocumentsEditable(procedure);
    if (!editableResult.isSuccess) {
        return editableResult;
    }

    const config = getProcedureDocumentTypeConfig(procedureDocument.type);

    if (config.isRequired) {
        const activeCount =
            await procedureDocumentRepository.countActiveByProcedureAndType(
                procedureDocument.procedureId,
                procedureDocument.type,
            );

        if (activeCount <= 1) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    str.procedures.errors
                        .procedureDocumentLastRequiredCannotBeDeleted,
            });
        }
    }

    const deleteResult = procedureDocument.delete();
    if (!deleteResult.isSuccess) {
        return deleteResult;
    }

    await executeInTransaction(() =>
        procedureDocumentRepository.save(procedureDocument),
    );

    return success();
}
