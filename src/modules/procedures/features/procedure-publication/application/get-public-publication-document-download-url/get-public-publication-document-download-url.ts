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
import { ProcedurePublication } from "../../domain/procedure-publication";
import { ProcedurePublicationDocumentVariant } from "../../domain/procedure-publication-document-variant";
import {
    type PublicPublicationDocumentDownloadTarget,
    procedurePublicationReadOnlyRepository,
} from "../../infrastructure/procedure-publication-read-only-repository";

export interface GetPublicPublicationDocumentDownloadUrlUseCaseInput {
    readonly procedurePublicationId: string;
    readonly variant?: ProcedurePublicationDocumentVariant;
}

/**
 * The stored notice document of a published publication, for anonymous download.
 * Publishing the notice publishes its document, so what still has to hold is
 * that the procedure it belongs to is itself public.
 *
 * Unlike the workspace export this never renders a missing document: generation
 * happens on publish, with a worker and a daily sweep behind it, and an
 * anonymous request must not be able to trigger a render. A notice whose
 * document has not landed yet is reported as missing, which is also what the
 * public page renders — the row without a download.
 */
export async function getPublicPublicationDocumentDownloadUrl({
    procedurePublicationId,
    variant = ProcedurePublicationDocumentVariant.Notice,
}: GetPublicPublicationDocumentDownloadUrlUseCaseInput): Promise<
    Result<CreatePresignedDocumentDownloadUrlResult>
> {
    const downloadTarget =
        await procedurePublicationReadOnlyRepository.findPublicDocumentDownloadTargetById(
            procedurePublicationId,
        );

    const documentId = downloadTarget
        ? resolveDocumentId(downloadTarget, variant)
        : null;

    if (
        documentId === null ||
        downloadTarget?.isAmendmentWorkingCopy !== false ||
        !isPublishedProcedureStatus(downloadTarget.procedureStatus)
    ) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    return await documentService.createPresignedDownloadUrl(documentId);
}

function resolveDocumentId(
    target: PublicPublicationDocumentDownloadTarget,
    variant: ProcedurePublicationDocumentVariant,
): string | null {
    const hasCorrigendumNotice = ProcedurePublication.hasCorrigendumNotice(
        target.formKey,
        target.kind,
    );

    if (variant === ProcedurePublicationDocumentVariant.Consolidated) {
        return hasCorrigendumNotice ? target.exportedDocumentId : null;
    }

    return hasCorrigendumNotice
        ? target.corrigendumNoticeDocumentId
        : target.exportedDocumentId;
}
