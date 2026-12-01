import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransactionForResult } from "@/building-blocks/infrastructure/database";
import type { Concession } from "../../../concession";
import type { ConcessionDocument } from "../../domain/concession-document";
import {
    isAmendmentConcessionDocumentType,
    isPreviousAmendmentConcessionDocument,
    isRequiredConcessionDocumentType,
} from "../../domain/concession-document-type";
import { concessionDocumentRepository } from "../../infrastructure/concession-document-repository";
import {
    ensureConcessionDocumentsEditable,
    findConcessionDocumentEditableUnderLock,
} from "../ensure-concession-documents-editable/ensure-concession-documents-editable";

export interface UpdateConcessionDocumentStatusUseCaseInput {
    readonly concession: Concession;
    readonly concessionDocument: ConcessionDocument;
}

export async function updateConcessionDocumentStatus({
    concession,
    concessionDocument,
}: UpdateConcessionDocumentStatusUseCaseInput): Promise<Result> {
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

        // Counted under the lock, so two deletions of the last two required
        // documents cannot both see the other one still active.
        const lastRequiredResult = await ensureNotLastRequiredDocument(
            concession,
            lockedDocument,
        );
        if (!lastRequiredResult.isSuccess) {
            return lastRequiredResult;
        }

        const deleteResult = lockedDocument.delete();
        if (!deleteResult.isSuccess) {
            return deleteResult;
        }

        await concessionDocumentRepository.save(lockedDocument);

        return success();
    });
}

async function ensureNotLastRequiredDocument(
    concession: Concession,
    concessionDocument: ConcessionDocument,
): Promise<Result> {
    // Inside an amendment the required set is the amendment's own, so its
    // споразумение and решение are as undeletable there as the contract is on a
    // real concession — and the amendment types stay deletable on the original,
    // where they are merged history rather than a requirement.
    const isRequired = isRequiredConcessionDocumentType({
        law: concession.law,
        type: concessionDocument.type,
        isAmendment: concession.isAmendment,
    });

    // Only the acts attached inside this amendment carry its requirement: a
    // previous amendment's copy is merged history that may go, and it must not
    // stand in for the current amendment's act in the last-document count.
    const isPreviousAmendmentDocument = isPreviousAmendmentConcessionDocument({
        type: concessionDocument.type,
        sourceConcessionDocumentId:
            concessionDocument.sourceConcessionDocumentId,
        isAmendment: concession.isAmendment,
    });

    if (!isRequired || isPreviousAmendmentDocument) {
        return success();
    }

    const activeCount =
        await concessionDocumentRepository.countActiveByConcessionAndType(
            concessionDocument.concessionId,
            concessionDocument.type,
            {
                excludeCopiedFromOriginal:
                    concession.isAmendment &&
                    isAmendmentConcessionDocumentType(concessionDocument.type),
            },
        );

    if (activeCount <= 1) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                str.concessions.errors.documentLastRequiredCannotBeDeleted,
        });
    }

    return success();
}
