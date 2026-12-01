import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { concessionSubcontractingReadOnlyRepository } from "../infrastructure/concession-subcontracting-read-only-repository";

// Activity references are plain FKs validated at write time against
// what currently exists for the concession, not a structural ownership
// relationship (docs/adr/0025-concession-subcontractors.md).
export async function validateConcessionSubcontractingContractReferences(
    concessionId: string,
    activityIds: readonly string[],
): Promise<Result> {
    if (activityIds.length === 0) {
        return success();
    }

    const view =
        await concessionSubcontractingReadOnlyRepository.findViewByConcessionId(
            concessionId,
        );
    const validActivityIds = new Set(
        view.activities.map((activity) => activity.id),
    );

    if (activityIds.some((id) => !validActivityIds.has(id))) {
        return failure({
            kind: failureKind.validation,
            messageKeyword:
                str.concessions.errors
                    .subcontractingContractActivityReferenceInvalid,
            issues: [
                {
                    path: ["activityIds"],
                    messageKeyword:
                        str.concessions.errors
                            .subcontractingContractActivityReferenceInvalid,
                },
            ],
        });
    }

    return success();
}
