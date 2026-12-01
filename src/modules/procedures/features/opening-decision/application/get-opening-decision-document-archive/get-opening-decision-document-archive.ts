import "server-only";

import { str } from "@/building-blocks/application/localization";
import { documentService } from "@/building-blocks/document";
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
import type { OpeningDecision } from "../../domain/opening-decision";
import { openingDecisionDocumentReadOnlyRepository } from "../../infrastructure/opening-decision-document-read-only-repository";
import { openingDecisionRepository } from "../../infrastructure/opening-decision-repository";

export interface GetOpeningDecisionDocumentArchiveInput {
    readonly openingDecisionDocumentId: string;
    readonly authorizeManagement: (
        openingDecision: OpeningDecision,
    ) => Promise<void>;
}

export async function getOpeningDecisionDocumentArchive({
    openingDecisionDocumentId,
    authorizeManagement,
}: GetOpeningDecisionDocumentArchiveInput): Promise<
    Result<DecisionDownloadArchive>
> {
    const reference =
        await openingDecisionDocumentReadOnlyRepository.findReferenceById(
            openingDecisionDocumentId,
        );
    if (!reference) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    const [openingDecision, decisionDocument] = await Promise.all([
        openingDecisionRepository.findById(reference.openingDecisionId),
        documentService.findNameAndScopeById(reference.documentId),
    ]);
    if (!openingDecision || !decisionDocument) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    await authorizeManagement(openingDecision);

    return success(
        await buildDecisionDownloadArchive({
            decisionFileName: decisionDocument.name,
            decisionDocumentId: reference.documentId,
            publicationDocumentId: reference.publicationDocumentId,
            decisionScopeId: openingDecision.id,
        }),
    );
}
