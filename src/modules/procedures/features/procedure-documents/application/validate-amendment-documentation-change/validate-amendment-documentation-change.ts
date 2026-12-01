import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { procedureDocumentReadOnlyRepository } from "../../infrastructure/procedure-document-read-only-repository";

// An amendment starts from copies of the original's documents, so a change is
// either a document uploaded inside the amendment or a new version uploaded
// onto one of the copies; both are the rows that carry no source back-reference.
export async function validateAmendmentDocumentationChange(
    amendmentProcedureId: string,
): Promise<Result> {
    const hasChange =
        await procedureDocumentReadOnlyRepository.hasActiveDocumentChangedInAmendment(
            amendmentProcedureId,
        );

    if (hasChange) {
        return success();
    }

    return failure({
        kind: failureKind.validation,
        messageKeyword:
            str.procedures.errors.amendmentDocumentationChangeMissing,
    });
}
