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
import { amendmentDecisionDocumentFileName } from "../../documents/amendment-decision-document-content";
import type { AmendmentDecision } from "../../domain/amendment-decision";
import { amendmentDecisionDocumentReadOnlyRepository } from "../../infrastructure/amendment-decision-document-read-only-repository";
import { amendmentDecisionRepository } from "../../infrastructure/amendment-decision-repository";

export interface GetAmendmentDecisionDocumentArchiveInput {
    readonly amendmentDecisionDocumentId: string;
    readonly authorizeManagement: (
        amendmentDecision: AmendmentDecision,
    ) => Promise<void>;
}

export async function getAmendmentDecisionDocumentArchive({
    amendmentDecisionDocumentId,
    authorizeManagement,
}: GetAmendmentDecisionDocumentArchiveInput): Promise<
    Result<DecisionDownloadArchive>
> {
    const reference =
        await amendmentDecisionDocumentReadOnlyRepository.findReferenceById(
            amendmentDecisionDocumentId,
        );
    if (!reference) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    const amendmentDecision = await amendmentDecisionRepository.findById(
        reference.amendmentDecisionId,
    );
    if (!amendmentDecision) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    await authorizeManagement(amendmentDecision);

    return success(
        await buildDecisionDownloadArchive({
            decisionFileName: amendmentDecisionDocumentFileName,
            decisionDocumentId: reference.documentId,
            publicationDocumentId: reference.publicationDocumentId,
            decisionScopeId: amendmentDecision.id,
        }),
    );
}
