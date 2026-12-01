import "server-only";

import { type Result, success } from "@/building-blocks/domain/result";
// Imported by file path rather than the sibling feature barrel: the
// concession-documents feature already depends on the concession feature, so
// routing this back-edge through its index would make the feature dependency
// graph cyclic.
import { validateConcessionAmendmentDocuments } from "../../../concession-documents/application/validate-concession-amendment-documents/validate-concession-amendment-documents";
import type { Concession } from "../../domain/concession";
import { concessionRepository } from "../../infrastructure/concession-repository";

// The enrichment working copy of a migrated concession records no
// допълнително споразумение, so it requires none.
export async function getAmendmentDocumentsValidation(
    amendment: Concession,
): Promise<Result> {
    const original =
        amendment.amendmentOfConcessionId === null
            ? null
            : await concessionRepository.findById(
                  amendment.amendmentOfConcessionId,
              );

    if (original?.isEnrichedThroughWorkingCopy) {
        return success();
    }

    return validateConcessionAmendmentDocuments(amendment);
}
