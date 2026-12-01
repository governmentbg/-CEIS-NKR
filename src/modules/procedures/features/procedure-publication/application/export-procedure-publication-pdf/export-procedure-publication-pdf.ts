import "server-only";

import { str } from "@/building-blocks/application/localization";
import { documentService } from "@/building-blocks/document";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { logger } from "@/building-blocks/infrastructure/logging";
import {
    type PublicationFormPdfExport,
    PublicationFormStatus,
    publicationFormReadOnlyRepository,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import { procedureCorrigendumNoticeFileName } from "../../documents/procedure-corrigendum-notice-content";
import { ProcedurePublication } from "../../domain/procedure-publication";
import { ProcedurePublicationDocumentVariant } from "../../domain/procedure-publication-document-variant";
import { procedurePublicationReadOnlyRepository } from "../../infrastructure/procedure-publication-read-only-repository";
import type { PublicationActionTarget } from "../load-publication-for-action";
import { createProcedureBindingResolver } from "../procedure-binding-resolver";
import {
    renderPreviewProcedureCorrigendumNotice,
    storeProcedureCorrigendumNoticeDocument,
} from "../procedure-corrigendum-notice/procedure-corrigendum-notice-document";
import { publicationFormDocumentTitleKeyword } from "../publication-form-title-keyword";

export async function exportProcedurePublicationPdf(
    target: PublicationActionTarget,
    variant: ProcedurePublicationDocumentVariant = ProcedurePublicationDocumentVariant.Notice,
): Promise<Result<PublicationFormPdfExport>> {
    const hasCorrigendumNotice = ProcedurePublication.hasCorrigendumNotice(
        target.formKey,
        target.kind,
    );

    if (
        variant === ProcedurePublicationDocumentVariant.Consolidated &&
        !hasCorrigendumNotice
    ) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    if (
        variant === ProcedurePublicationDocumentVariant.Notice &&
        hasCorrigendumNotice
    ) {
        return exportCorrigendumNotice(target);
    }

    return publicationFormService.exportPdf({
        publicationFormId: target.publicationFormId,
        titleKeyword: publicationFormDocumentTitleKeyword(
            target.formKey,
            target.kind,
        ),
        // The publication's own procedure, so the document carries the same
        // live procedure values the editor shows and a submission would send.
        resolver: createProcedureBindingResolver(target.procedure),
    });
}

async function exportCorrigendumNotice(
    target: PublicationActionTarget,
): Promise<Result<PublicationFormPdfExport>> {
    const [corrigendum, formStatus] = await Promise.all([
        procedurePublicationReadOnlyRepository.findCorrigendumNoticeSourceById(
            target.procedurePublicationId,
        ),
        publicationFormReadOnlyRepository.findStatusById(
            target.publicationFormId,
        ),
    ]);

    if (!corrigendum || formStatus === null) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: keywords.publicationForms.errors.notFound,
        });
    }

    try {
        if (formStatus === PublicationFormStatus.Published) {
            return await exportStoredCorrigendumNotice(
                corrigendum.id,
                corrigendum.corrigendumNoticeDocumentId,
            );
        }

        const renderResult = await renderPreviewProcedureCorrigendumNotice({
            procedure: target.procedure,
            corrigendum,
        });

        if (!renderResult.isSuccess) {
            return renderResult;
        }

        return success({
            kind: "preview",
            fileName: renderResult.value.fileName,
            contentBase64: renderResult.value.content.toString("base64"),
        });
    } catch (error) {
        logger.error(error, "Rendering the corrigendum notice failed.", {
            procedurePublicationId: corrigendum.id,
        });

        return failure({
            kind: failureKind.state,
            messageKeyword: keywords.publicationForms.errors.exportServiceError,
        });
    }
}

async function exportStoredCorrigendumNotice(
    procedurePublicationId: string,
    storedDocumentId: string | null,
): Promise<Result<PublicationFormPdfExport>> {
    let documentId = storedDocumentId;

    if (documentId === null) {
        const storeResult = await storeProcedureCorrigendumNoticeDocument(
            procedurePublicationId,
        );

        if (!storeResult.isSuccess) {
            return storeResult;
        }

        documentId = storeResult.value.documentId;
    }

    const urlResult =
        await documentService.createPresignedDownloadUrl(documentId);

    if (!urlResult.isSuccess) {
        return urlResult;
    }

    return success({
        kind: "stored",
        fileName: procedureCorrigendumNoticeFileName,
        downloadUrl: urlResult.value.url,
    });
}
