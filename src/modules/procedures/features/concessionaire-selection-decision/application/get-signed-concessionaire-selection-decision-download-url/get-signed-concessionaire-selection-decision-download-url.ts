import "server-only";

import { str } from "@/building-blocks/application/localization";
import { documentService } from "@/building-blocks/document";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import type { ConcessionaireSelectionDecision } from "../../domain/concessionaire-selection-decision";

export type GetSignedConcessionaireSelectionDecisionDownloadUrlResult = {
    readonly url: string;
};

export async function getSignedConcessionaireSelectionDecisionDownloadUrlUseCase(
    decision: ConcessionaireSelectionDecision,
): Promise<Result<GetSignedConcessionaireSelectionDecisionDownloadUrlResult>> {
    if (!decision.signedDocumentId) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    return await documentService.createPresignedDownloadUrl(
        decision.signedDocumentId,
    );
}
