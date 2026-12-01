import "server-only";

import type { CreatePresignedDocumentDownloadUrlResult } from "@/building-blocks/document";
import type { Result } from "@/building-blocks/domain/result";
import { procedureComplaintReadOnlyRepository } from "../../infrastructure/procedure-complaint-read-only-repository";
import { createPublicComplaintDocumentDownloadUrl } from "../get-public-complaint-document-download-url/get-public-complaint-document-download-url";
import type { GetPublicComplaintDecisionDocumentDownloadUrlInput } from "./get-public-complaint-decision-document-download-url.validation";

// A decision or ruling is public under the same rule as its complaint's PDF.
export async function getPublicComplaintDecisionDocumentDownloadUrl({
    decisionId,
}: GetPublicComplaintDecisionDocumentDownloadUrlInput): Promise<
    Result<CreatePresignedDocumentDownloadUrlResult>
> {
    return await createPublicComplaintDocumentDownloadUrl(
        await procedureComplaintReadOnlyRepository.findPublicDecisionDownloadTargetById(
            decisionId,
        ),
    );
}
