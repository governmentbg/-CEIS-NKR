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
import type { ConcessionTerminationInfo } from "../../domain/concession-termination-info";

export async function getSignedConcessionTerminationInfoDownloadUrl(
    terminationInfo: ConcessionTerminationInfo,
): Promise<Result<CreatePresignedDocumentDownloadUrlResult>> {
    if (!terminationInfo.signedDocumentId) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.concessions.errors.notFound,
        });
    }

    return await documentService.createPresignedDownloadUrl(
        terminationInfo.signedDocumentId,
    );
}
