import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import type { DecisionDownloadArchive } from "../../../../decision-download-archive";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import { amendmentDecisionRepository } from "../../infrastructure/amendment-decision-repository";
import { getSignedAmendmentDecisionArchive } from "./get-signed-amendment-decision-archive";

// The route handler's entry point: authorization is bound here so the handler
// stays routing and the rule lives with the use case it guards.
export async function getSignedAmendmentDecisionArchiveDownload(
    amendmentDecisionId: string,
): Promise<Result<DecisionDownloadArchive>> {
    const amendmentDecision =
        await amendmentDecisionRepository.findById(amendmentDecisionId);
    if (!amendmentDecision) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    await procedureAuthorizationService.canManageAmendmentDecision(
        amendmentDecision,
    );

    return getSignedAmendmentDecisionArchive(amendmentDecision);
}
