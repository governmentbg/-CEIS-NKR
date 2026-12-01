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

export interface UpdateConcessionDocumentDescriptionUseCaseInput {
    readonly concession: Concession;
    readonly concessionDocument: ConcessionDocument;
    readonly description: string;
}

export async function updateConcessionDocumentDescription({
    concession,
    concessionDocument,
    description,
}: UpdateConcessionDocumentDescriptionUseCaseInput): Promise<Result> {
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
        const updateResult = lockedDocument.updateDescription(description);
        if (!updateResult.isSuccess) {
            return updateResult;
        }

        await concessionDocumentRepository.save(lockedDocument);

        return success();
    });
}
