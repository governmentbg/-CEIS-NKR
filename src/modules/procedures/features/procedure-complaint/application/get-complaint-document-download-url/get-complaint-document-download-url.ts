import "server-only";

import { str } from "@/building-blocks/application/localization";
import { documentService } from "@/building-blocks/document";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import { complaintDocumentField } from "../../domain/complaint-document";
import type { ProcedureComplaint } from "../../domain/procedure-complaint";
import type { GetComplaintDocumentDownloadUrlInput } from "./get-complaint-document-download-url.validation";

export type GetComplaintDocumentDownloadUrlResult = {
    readonly url: string;
};

// Resolves the requested file to one the complaint actually owns, so a document
// id from elsewhere in the registry can never be handed out through the
// complaint's download action.
function resolveDocumentId(
    procedureComplaint: ProcedureComplaint,
    input: Pick<
        GetComplaintDocumentDownloadUrlInput,
        "documentField" | "documentId"
    >,
): string | null {
    switch (input.documentField) {
        case complaintDocumentField.complaint:
            return procedureComplaint.complaintDocumentId;
        case complaintDocumentField.additional:
            return (
                procedureComplaint.additionalDocuments.find(
                    (document) => document.documentId === input.documentId,
                )?.documentId ?? null
            );
        case complaintDocumentField.decision:
            return (
                procedureComplaint.decisions.find(
                    (decision) => decision.documentId === input.documentId,
                )?.documentId ?? null
            );
    }
}

export async function getComplaintDocumentDownloadUrlUseCase(
    procedureComplaint: ProcedureComplaint,
    input: Pick<
        GetComplaintDocumentDownloadUrlInput,
        "documentField" | "documentId"
    >,
): Promise<Result<GetComplaintDocumentDownloadUrlResult>> {
    const documentId = resolveDocumentId(procedureComplaint, input);

    if (!documentId) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    return await documentService.createPresignedDownloadUrl(documentId);
}
