import "server-only";

import { getTranslator } from "../../../application/localization";
import { documentService } from "../../../document";
import { keywords } from "../../../domain/domain-keywords";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "../../../domain/result";
import { logger } from "../../../infrastructure/logging";
import type { PublicationFormBindingResolver } from "../../domain";
import { publicationFormExportErrorKeywords } from "../../domain/publication-form-export-error-keywords";
import type { PublicationFormPdfExport } from "../../domain/publication-form-pdf-export";
import { PublicationFormStatus } from "../../domain/publication-form-status";
import {
    type PublicationFormView,
    publicationFormReadOnlyRepository,
} from "../../infrastructure/publication-form-read-only-repository";
import {
    type NoticeDocumentNaming,
    noticeDocumentLocale,
    toNoticeDocumentNames,
} from "./notice-document-naming";
import { renderNoticePdf } from "./render-notice-pdf";
import { resolveLiveFormAnswers } from "./resolve-form-answers";
import { storePublishedNoticeDocument } from "./store-published-notice-document";

export interface ExportPublicationFormPdfInput extends NoticeDocumentNaming {
    readonly publicationFormId: string;
    // Resolves the values bound to the owning module's own records. Supplying it
    // is what keeps the document in step with the notice that would be
    // submitted; without it the export reads the last-synced copy.
    readonly resolver?: PublicationFormBindingResolver;
}

export async function exportPublicationFormPdf(
    input: ExportPublicationFormPdfInput,
): Promise<Result<PublicationFormPdfExport>> {
    const [form, translate] = await Promise.all([
        publicationFormReadOnlyRepository.findById(input.publicationFormId),
        getTranslator(noticeDocumentLocale),
    ]);

    if (!form) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: keywords.publicationForms.errors.notFound,
            resource: input.publicationFormId,
        });
    }

    const { title, fileName } = toNoticeDocumentNames(translate, input);

    if (form.status === PublicationFormStatus.Published) {
        return exportPublishedDocument(form, input, fileName);
    }

    const answers = await resolveLiveFormAnswers(form, input.resolver);

    // A preview is rendered fresh on every request and never kept: the answers
    // behind it can still change, and a stored copy would start lying the moment
    // the author edited.
    try {
        const content = await renderNoticePdf({
            answers,
            title,
            translate,
            locale: noticeDocumentLocale,
        });

        return success({
            kind: "preview",
            fileName,
            contentBase64: content.toString("base64"),
        });
    } catch (error) {
        return reportRenderFailure(error, form);
    }
}

// A published notice is answered with the one document the register keeps. The
// document is normally produced by the publication transition; a form that
// still has none — because that job exhausted its retries, or because the form
// was published before any of this existed — produces it here, inline, so the
// reader gets the same bytes that are stored rather than a second rendering.
async function exportPublishedDocument(
    form: PublicationFormView,
    input: ExportPublicationFormPdfInput,
    fileName: string,
): Promise<Result<PublicationFormPdfExport>> {
    if (form.exportedDocumentId) {
        return toStoredExport(form.exportedDocumentId, fileName);
    }

    let storeResult: Awaited<ReturnType<typeof storePublishedNoticeDocument>>;

    try {
        storeResult = await storePublishedNoticeDocument({
            publicationFormId: form.id,
            titleKeyword: input.titleKeyword,
            titleValues: input.titleValues,
            fileNameKeyword: input.fileNameKeyword,
            fileNameValues: input.fileNameValues,
        });
    } catch (error) {
        return reportRenderFailure(error, form);
    }

    if (!storeResult.isSuccess) {
        return storeResult;
    }

    return toStoredExport(storeResult.value.documentId, fileName);
}

// Rendering may reach the publisher's own service over HTTP, which makes an
// outage an expected failure of the export rather than a bug — reported as a
// Result instead of thrown.
function reportRenderFailure(
    error: unknown,
    form: PublicationFormView,
): Result<PublicationFormPdfExport> {
    logger.error(error, "Rendering the publication form failed.", {
        publicationFormId: form.id,
        formKey: form.formKey,
    });

    return failure({
        kind: failureKind.state,
        messageKeyword: publicationFormExportErrorKeywords(form.formKey)
            .exportServiceError,
    });
}

async function toStoredExport(
    documentId: string,
    fileName: string,
): Promise<Result<PublicationFormPdfExport>> {
    const urlResult =
        await documentService.createPresignedDownloadUrl(documentId);

    if (!urlResult.isSuccess) {
        return urlResult;
    }

    return success({
        kind: "stored",
        fileName,
        downloadUrl: urlResult.value.url,
    });
}
