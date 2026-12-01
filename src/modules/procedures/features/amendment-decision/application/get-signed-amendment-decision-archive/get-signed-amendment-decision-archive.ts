import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import {
    buildDecisionDownloadArchive,
    type DecisionDownloadArchive,
} from "../../../../decision-download-archive";
import { signedAmendmentDecisionFileName } from "../../documents/amendment-decision-document-content";
import type { AmendmentDecision } from "../../domain/amendment-decision";
import { amendmentDecisionDocumentReadOnlyRepository } from "../../infrastructure/amendment-decision-document-read-only-repository";

// The signed decision travels with the publication it was signed against. That
// is the active version's snapshot: generating a new version is refused once the
// decision is signed, so the active version stays the one the signature was
// produced from.
export async function getSignedAmendmentDecisionArchive(
    amendmentDecision: AmendmentDecision,
): Promise<Result<DecisionDownloadArchive>> {
    if (!amendmentDecision.signedAmendmentDecisionDocumentId) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    const signedFrom =
        await amendmentDecisionDocumentReadOnlyRepository.findActiveReference(
            amendmentDecision.id,
        );

    return success(
        await buildDecisionDownloadArchive({
            decisionFileName: signedAmendmentDecisionFileName,
            decisionDocumentId:
                amendmentDecision.signedAmendmentDecisionDocumentId,
            publicationDocumentId: signedFrom?.publicationDocumentId ?? null,
            decisionScopeId: amendmentDecision.id,
        }),
    );
}
