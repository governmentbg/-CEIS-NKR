import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
    type ValidationIssue,
} from "@/building-blocks/domain/result";
import type { Concession } from "../../../concession";
import { getRequiredConcessionAmendmentDocumentTypes } from "../../domain/concession-document-type";
import { concessionDocumentReadOnlyRepository } from "../../infrastructure/concession-document-read-only-repository";

// The document half of the amendment publish gate: the допълнително споразумение
// must be attached and not deleted; the решение/акт is optional. A separate set
// from the award notice's, and read by a separate validator, because marking the
// споразумение required in the per-law matrix would make every concession in the
// register unpublishable — it cannot exist when a concession is first published.
//
// Only documents attached inside this amendment count. A repeat amendment starts
// with copies of the previous amendments' acts, and letting those copies satisfy
// the gate would let the second amendment publish without any act of its own.
export async function validateConcessionAmendmentDocuments(
    amendment: Concession,
): Promise<Result> {
    const activeTypes =
        await concessionDocumentReadOnlyRepository.findActiveTypes(
            amendment.id,
            { excludeCopiedFromOriginal: true },
        );

    const activeTypeSet = new Set(activeTypes);

    const missingTypes = getRequiredConcessionAmendmentDocumentTypes().filter(
        (type) => !activeTypeSet.has(type),
    );

    if (missingTypes.length === 0) {
        return success();
    }

    const issues: ValidationIssue[] = missingTypes.map((type) => ({
        path: ["type", type],
        messageKeyword:
            str.concessions.errors.amendmentDocumentRequiredTypeMissing,
    }));

    return failure({
        kind: failureKind.validation,
        messageKeyword:
            str.concessions.errors.amendmentDocumentRequiredTypeMissing,
        issues,
    });
}
