import "server-only";

import type { Result } from "@/building-blocks/domain/result";
import type { DecisionDownloadArchive } from "../../../../decision-download-archive";
import { procedureAuthorizationService } from "../../../../procedure-authorization-service";
import { getOpeningDecisionDocumentArchive } from "./get-opening-decision-document-archive";

// The route handler's entry point: authorization is bound here so the handler
// stays routing and the rule lives with the use case it guards.
export async function getOpeningDecisionDocumentArchiveDownload(
    openingDecisionDocumentId: string,
): Promise<Result<DecisionDownloadArchive>> {
    return getOpeningDecisionDocumentArchive({
        openingDecisionDocumentId,
        authorizeManagement: (openingDecision) =>
            procedureAuthorizationService.canManageOpeningDecision(
                openingDecision,
            ),
    });
}
