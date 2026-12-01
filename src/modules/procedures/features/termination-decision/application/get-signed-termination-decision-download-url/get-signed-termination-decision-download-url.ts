import "server-only";

import { str } from "@/building-blocks/application/localization";
import { documentService } from "@/building-blocks/document";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import type { TerminationDecision } from "../../domain/termination-decision";

export type GetSignedTerminationDecisionDownloadUrlResult = {
    readonly url: string;
};

export async function getSignedTerminationDecisionDownloadUrlUseCase(
    terminationDecision: TerminationDecision,
): Promise<Result<GetSignedTerminationDecisionDownloadUrlResult>> {
    if (!terminationDecision.signedTerminationDecisionDocumentId) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    return await documentService.createPresignedDownloadUrl(
        terminationDecision.signedTerminationDecisionDocumentId,
    );
}
