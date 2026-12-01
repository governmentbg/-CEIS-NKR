import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import type { DecisionDownloadArchive } from "../../../../decision-download-archive";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import { openingDecisionRepository } from "../../infrastructure/opening-decision-repository";
import { getSignedOpeningDecisionArchive } from "./get-signed-opening-decision-archive";

// The route handler's entry point: authorization is bound here so the handler
// stays routing and the rule lives with the use case it guards.
export async function getSignedOpeningDecisionArchiveDownload(
    openingDecisionId: string,
): Promise<Result<DecisionDownloadArchive>> {
    const openingDecision =
        await openingDecisionRepository.findById(openingDecisionId);
    if (!openingDecision) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    await procedureAuthorizationService.canManageOpeningDecision(
        openingDecision,
    );

    return getSignedOpeningDecisionArchive(openingDecision);
}
