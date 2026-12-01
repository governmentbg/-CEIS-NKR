import "server-only";

import { str } from "@/building-blocks/application/localization";
import {
    type CreatePresignedDocumentDownloadUrlResult,
    documentService,
} from "@/building-blocks/document";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import { isPublishedProcedureStatus } from "../../domain/procedure-status";
import type { SignedDecisionKind } from "../../domain/signed-decision-kind";
import { publicSignedDecisionReadOnlyRepository } from "../../infrastructure/public-signed-decision-read-only-repository";

export interface GetPublicSignedDecisionDownloadUrlUseCaseInput {
    readonly kind: SignedDecisionKind;
    readonly decisionId: string;
}

/**
 * The signed decision behind a public registry file, for anonymous download.
 * Signing a decision publishes it, so there is no per-decision visibility flag
 * to consult; what still has to hold is that the procedure it belongs to is
 * itself public. A decision the rule does not admit is reported as missing
 * rather than forbidden, so an anonymous caller learns nothing about it.
 *
 * Unlike the document download this use case takes no authorization callback:
 * management downloads their own decisions through the workspace actions, so
 * there is no private variant for it to serve.
 */
export async function getPublicSignedDecisionDownloadUrl({
    kind,
    decisionId,
}: GetPublicSignedDecisionDownloadUrlUseCaseInput): Promise<
    Result<CreatePresignedDocumentDownloadUrlResult>
> {
    const downloadTarget =
        await publicSignedDecisionReadOnlyRepository.findSignedDecisionDownloadTarget(
            { kind, decisionId },
        );

    if (
        !downloadTarget ||
        downloadTarget.isAmendmentWorkingCopy ||
        !isPublishedProcedureStatus(downloadTarget.procedureStatus)
    ) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    return await documentService.createPresignedDownloadUrl(
        downloadTarget.documentId,
    );
}
