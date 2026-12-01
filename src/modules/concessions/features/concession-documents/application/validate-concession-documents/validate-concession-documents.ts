import "server-only";

import { str } from "@/building-blocks/application/localization";
import type { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import {
    failure,
    failureKind,
    type Result,
    success,
    type ValidationIssue,
} from "@/building-blocks/domain/result";
import { getRequiredConcessionDocumentTypes } from "../../domain/concession-document-type";
import { concessionDocumentReadOnlyRepository } from "../../infrastructure/concession-document-read-only-repository";

// The document half of the publish gate: every type the concession's law marks
// required must be attached and not deleted. A concession published with no
// contract is a register entry missing the only artifact it exists to record.
export async function validateConcessionDocuments(
    concessionId: string,
    law: ConcessionLaw,
): Promise<Result> {
    const activeTypes =
        await concessionDocumentReadOnlyRepository.findActiveTypes(
            concessionId,
        );
    const activeTypeSet = new Set(activeTypes);

    const missingTypes = getRequiredConcessionDocumentTypes(law).filter(
        (type) => !activeTypeSet.has(type),
    );

    if (missingTypes.length === 0) {
        return success();
    }

    const issues: ValidationIssue[] = missingTypes.map((type) => ({
        path: ["type", type],
        messageKeyword: str.concessions.errors.documentRequiredTypeMissing,
    }));

    return failure({
        kind: failureKind.validation,
        messageKeyword: str.concessions.errors.documentRequiredTypeMissing,
        issues,
    });
}
