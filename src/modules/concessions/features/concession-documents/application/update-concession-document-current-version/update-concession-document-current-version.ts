import "server-only";

import { type Result, success } from "@/building-blocks/domain/result";
import { executeInTransactionForResult } from "@/building-blocks/infrastructure/database";
import type { Concession } from "../../../concession";
import type { ConcessionDocument } from "../../domain/concession-document";
import { concessionDocumentRepository } from "../../infrastructure/concession-document-repository";
import {
    ensureConcessionDocumentsEditable,
    findConcessionDocumentEditableUnderLock,
} from "../ensure-concession-documents-editable/ensure-concession-documents-editable";

export interface UpdateConcessionDocumentCurrentVersionUseCaseInput {
    readonly concession: Concession;
    readonly concessionDocument: ConcessionDocument;
    readonly documentId: string;
}

export async function updateConcessionDocumentCurrentVersion({
    concession,
    concessionDocument,
    documentId,
}: UpdateConcessionDocumentCurrentVersionUseCaseInput): Promise<Result> {
    const editableResult = await ensureConcessionDocumentsEditable(
        concession,
        concessionDocument.type,
    );
    if (!editableResult.isSuccess) {
        return editableResult;
    }

    return executeInTransactionForResult(async () => {
        const lockedResult =
            await findConcessionDocumentEditableUnderLock(concessionDocument);
        if (!lockedResult.isSuccess) {
            return lockedResult;
        }

        const lockedDocument = lockedResult.value;
        const versionResult = lockedDocument.addVersion(documentId);
        if (!versionResult.isSuccess) {
            return versionResult;
        }

        await concessionDocumentRepository.save(lockedDocument);

        return success();
    });
}
