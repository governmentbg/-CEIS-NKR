import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { isTerminationConcessionDocumentType } from "../../domain/concession-document-type";
import { concessionDocumentReadOnlyRepository } from "../../infrastructure/concession-document-read-only-repository";

// The document half of the termination gate: at least one active document of a
// termination type must be attached, whichever of the three it is. That is an OR
// across the types, which the per-type `isRequired` flag cannot express — it
// feeds the publish gate, where every required type must be present — so the
// check lives here instead.
export async function validateConcessionTerminationDocuments(
    concessionId: string,
): Promise<Result> {
    const activeTypes =
        await concessionDocumentReadOnlyRepository.findActiveTypes(
            concessionId,
        );

    if (!activeTypes.some(isTerminationConcessionDocumentType)) {
        return failure({
            kind: failureKind.validation,
            messageKeyword: str.concessions.errors.terminationDocumentRequired,
        });
    }

    return success();
}
