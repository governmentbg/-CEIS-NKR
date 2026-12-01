import "server-only";

import { str } from "@/building-blocks/application/localization";
import { documentService } from "@/building-blocks/document";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import type { TerminationDecision } from "../../domain/termination-decision";
import { terminationDecisionDocumentReadOnlyRepository } from "../../infrastructure/termination-decision-document-read-only-repository";
import { terminationDecisionRepository } from "../../infrastructure/termination-decision-repository";

export type GetTerminationDecisionDocumentDownloadUrlResult = {
    readonly url: string;
};

export interface GetTerminationDecisionDocumentDownloadUrlUseCaseInput {
    readonly terminationDecisionDocumentId: string;
    readonly authorizeManagement: (
        terminationDecision: TerminationDecision,
    ) => Promise<void>;
}

export async function getTerminationDecisionDocumentDownloadUrl({
    terminationDecisionDocumentId,
    authorizeManagement,
}: GetTerminationDecisionDocumentDownloadUrlUseCaseInput): Promise<
    Result<GetTerminationDecisionDocumentDownloadUrlResult>
> {
    const reference =
        await terminationDecisionDocumentReadOnlyRepository.findReferenceById(
            terminationDecisionDocumentId,
        );
    if (!reference) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    const terminationDecision = await terminationDecisionRepository.findById(
        reference.terminationDecisionId,
    );
    if (!terminationDecision) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.terminationDecisionNotFound,
        });
    }

    await authorizeManagement(terminationDecision);

    return await documentService.createPresignedDownloadUrl(
        reference.documentId,
    );
}
