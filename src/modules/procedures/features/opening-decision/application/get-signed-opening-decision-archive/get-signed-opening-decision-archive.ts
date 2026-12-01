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
import { signedOpeningDecisionFileName } from "../../documents/opening-decision-document-content";
import type { OpeningDecision } from "../../domain/opening-decision";
import { OpeningDecisionDocumentType } from "../../domain/opening-decision-document-type";
import { openingDecisionDocumentReadOnlyRepository } from "../../infrastructure/opening-decision-document-read-only-repository";

// The signed decision travels with the publication it was signed against. That
// is the active signature version's snapshot: generating a new version is
// refused once the decision is signed, so the active one stays the version the
// signature was produced from.
export async function getSignedOpeningDecisionArchive(
    openingDecision: OpeningDecision,
): Promise<Result<DecisionDownloadArchive>> {
    if (!openingDecision.signedOpeningDecisionDocumentId) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    const signedFrom =
        await openingDecisionDocumentReadOnlyRepository.findActiveReferenceByType(
            openingDecision.id,
            OpeningDecisionDocumentType.ConcedentSignature,
        );

    return success(
        await buildDecisionDownloadArchive({
            decisionFileName: signedOpeningDecisionFileName,
            decisionDocumentId: openingDecision.signedOpeningDecisionDocumentId,
            publicationDocumentId: signedFrom?.publicationDocumentId ?? null,
            decisionScopeId: openingDecision.id,
        }),
    );
}
