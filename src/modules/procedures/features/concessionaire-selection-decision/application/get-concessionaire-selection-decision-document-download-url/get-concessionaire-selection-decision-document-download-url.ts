import "server-only";

import { str } from "@/building-blocks/application/localization";
import { documentService } from "@/building-blocks/document";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import type { ConcessionaireSelectionDecision } from "../../domain/concessionaire-selection-decision";
import { concessionaireSelectionDecisionDocumentReadOnlyRepository } from "../../infrastructure/concessionaire-selection-decision-document-read-only-repository";
import { concessionaireSelectionDecisionRepository } from "../../infrastructure/concessionaire-selection-decision-repository";

export type GetConcessionaireSelectionDecisionDocumentDownloadUrlResult = {
    readonly url: string;
};

export interface GetConcessionaireSelectionDecisionDocumentDownloadUrlUseCaseInput {
    readonly concessionaireSelectionDecisionDocumentId: string;
    readonly authorizeManagement: (
        decision: ConcessionaireSelectionDecision,
    ) => Promise<void>;
}

export async function getConcessionaireSelectionDecisionDocumentDownloadUrl({
    concessionaireSelectionDecisionDocumentId,
    authorizeManagement,
}: GetConcessionaireSelectionDecisionDocumentDownloadUrlUseCaseInput): Promise<
    Result<GetConcessionaireSelectionDecisionDocumentDownloadUrlResult>
> {
    const reference =
        await concessionaireSelectionDecisionDocumentReadOnlyRepository.findReferenceById(
            concessionaireSelectionDecisionDocumentId,
        );
    if (!reference) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    const decision = await concessionaireSelectionDecisionRepository.findById(
        reference.concessionaireSelectionDecisionId,
    );
    if (!decision) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    await authorizeManagement(decision);

    return await documentService.createPresignedDownloadUrl(
        reference.documentId,
    );
}
