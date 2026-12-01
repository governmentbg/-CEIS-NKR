import "server-only";

import { type Result, success } from "@/building-blocks/domain/result";
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import type { Procedure } from "../../../procedure";
import { ProcedureDocument } from "../../domain/procedure-document";
import {
    getProcedureDocumentTypeConfig,
    type ProcedureDocumentType,
} from "../../domain/procedure-document-type";
import { procedureDocumentRepository } from "../../infrastructure/procedure-document-repository";
import { ensureProcedureDocumentsAddable } from "../ensure-procedure-documents-editable/ensure-procedure-documents-editable";

export interface CreateProcedureDocumentUseCaseInput {
    readonly procedure: Procedure;
    readonly documentId: string;
    readonly type: ProcedureDocumentType;
    readonly description: string;
}

export interface CreateProcedureDocumentResult {
    readonly procedureDocumentId: string;
}

export async function createProcedureDocument(
    input: CreateProcedureDocumentUseCaseInput,
): Promise<Result<CreateProcedureDocumentResult>> {
    const addableResult = await ensureProcedureDocumentsAddable(
        input.procedure,
    );
    if (!addableResult.isSuccess) {
        return addableResult;
    }

    const config = getProcedureDocumentTypeConfig(input.type);

    if (!config.isMultiple) {
        const existing =
            await procedureDocumentRepository.findActiveByProcedureAndType(
                input.procedure.id,
                input.type,
            );

        if (existing) {
            return replaceSingleTypeDocument(existing, input);
        }
    }

    const documentResult = ProcedureDocument.create({
        procedureId: input.procedure.id,
        type: input.type,
        description: input.description,
        documentId: input.documentId,
    });
    if (!documentResult.isSuccess) {
        return documentResult;
    }

    await executeInTransaction(() =>
        procedureDocumentRepository.save(documentResult.value),
    );

    return success({ procedureDocumentId: documentResult.value.id });
}

async function replaceSingleTypeDocument(
    procedureDocument: ProcedureDocument,
    input: CreateProcedureDocumentUseCaseInput,
): Promise<Result<CreateProcedureDocumentResult>> {
    const existingEditableResult =
        input.procedure.ensureExistingDocumentsEditable();
    if (!existingEditableResult.isSuccess) {
        return existingEditableResult;
    }

    const descriptionResult = procedureDocument.updateDescription(
        input.description,
    );
    if (!descriptionResult.isSuccess) {
        return descriptionResult;
    }

    const versionResult = procedureDocument.addVersion(input.documentId);
    if (!versionResult.isSuccess) {
        return versionResult;
    }

    await executeInTransaction(() =>
        procedureDocumentRepository.save(procedureDocument),
    );

    return success({ procedureDocumentId: procedureDocument.id });
}
