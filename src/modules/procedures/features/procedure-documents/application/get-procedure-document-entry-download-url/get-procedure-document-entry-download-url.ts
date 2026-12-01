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
import { isPublishedProcedureStatus } from "../../../procedure";
import { ProcedureDocumentStatus } from "../../domain/procedure-document-status";
import { procedureDocumentReadOnlyRepository } from "../../infrastructure/procedure-document-read-only-repository";

export interface GetProcedureDocumentEntryDownloadUrlUseCaseInput {
    readonly procedureDocumentId: string;
    readonly procedureDocumentEntryId: string;
    readonly authorizeManagement: (procedureId: string) => Promise<void>;
}

export async function getProcedureDocumentEntryDownloadUrl({
    procedureDocumentId,
    procedureDocumentEntryId,
    authorizeManagement,
}: GetProcedureDocumentEntryDownloadUrlUseCaseInput): Promise<
    Result<CreatePresignedDocumentDownloadUrlResult>
> {
    const downloadTarget =
        await procedureDocumentReadOnlyRepository.findEntryDownloadTargetById(
            procedureDocumentEntryId,
        );

    if (
        downloadTarget?.procedureDocumentId !== procedureDocumentId ||
        downloadTarget.documentStatus === ProcedureDocumentStatus.Deleted
    ) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.procedureDocumentNotFound,
        });
    }

    const isAnonymouslyDownloadable =
        downloadTarget.documentIsPublic &&
        downloadTarget.entryIsPublic &&
        isPublishedProcedureStatus(downloadTarget.procedureStatus);

    if (!isAnonymouslyDownloadable) {
        await authorizeManagement(downloadTarget.procedureId);
    }

    return await documentService.createPresignedDownloadUrl(
        downloadTarget.documentId,
    );
}
