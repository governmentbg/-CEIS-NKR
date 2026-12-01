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
import { executeInTransaction } from "../../../infrastructure/database";
import { logger } from "../../../infrastructure/logging";
import { publicationFormExportErrorKeywords } from "../../domain/publication-form-export-error-keywords";
import { PublicationFormStatus } from "../../domain/publication-form-status";
import { publicationFormReadOnlyRepository } from "../../infrastructure/publication-form-read-only-repository";
import { publicationFormRepository } from "../../infrastructure/publication-form-repository";
import { publicationFormSubmissionReadOnlyRepository } from "../../infrastructure/publication-form-submission-read-only-repository";
import {
    type NoticeDocumentNaming,
    noticeDocumentContentType,
    noticeDocumentLocale,
    toNoticeDocumentNames,
} from "./notice-document-naming";
import { renderNoticePdf } from "./render-notice-pdf";

export interface StorePublishedNoticeDocumentInput
    extends NoticeDocumentNaming {
    readonly publicationFormId: string;
}

export interface StoredNoticeDocument {
    readonly documentId: string;
    readonly fileName: string;
}

// Produces the published notice document and attaches it to its form, once.
//
// Called from two places — the queue job the publication transition schedules,
// and an export request for a published form that has none yet — so it must be
// safe to run twice and safe to lose a race with itself.
//
// A failure Result is terminal: nothing about the form will make the next
// attempt succeed. A thrown error is not: rendering goes through an external
// service, and the caller retries.
export async function storePublishedNoticeDocument(
    input: StorePublishedNoticeDocumentInput,
): Promise<Result<StoredNoticeDocument>> {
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

    if (form.exportedDocumentId) {
        return success({ documentId: form.exportedDocumentId, fileName });
    }

    if (form.status !== PublicationFormStatus.Published) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                keywords.publicationForms.errors.invalidStatusTransition,
        });
    }

    // A migrated form's only legal rendering is the PDF of its legacy notice
    // XML; one rendered from its mapped answers would pass for that notice.
    if (form.isMigrated) {
        return failure({
            kind: failureKind.state,
            messageKeyword: publicationFormExportErrorKeywords(form.formKey)
                .publishedNoticeUnavailable,
        });
    }

    const artifact =
        await publicationFormSubmissionReadOnlyRepository.findPublishedNoticeArtifact(
            input.publicationFormId,
        );

    // Without the attempt that was published there is nothing authoritative to
    // render: the form's own answers describe the notice but are not it, and a
    // document built from them would carry identifiers the publisher never saw.
    if (!artifact) {
        logger.error(
            new Error("Published publication form has no published attempt."),
            "The published notice document cannot be produced.",
            { publicationFormId: form.id, formKey: form.formKey },
        );

        return failure({
            kind: failureKind.state,
            messageKeyword: publicationFormExportErrorKeywords(form.formKey)
                .publishedNoticeUnavailable,
        });
    }

    const content = await renderNoticePdf({
        answers: artifact.submittedAnswers,
        serializedOutput: artifact.serializedOutput,
        providerVersion: artifact.providerVersion,
        title,
        translate,
        locale: noticeDocumentLocale,
    });

    const documentResult = await documentService.createGeneratedDocument({
        body: content,
        name: fileName,
        contentType: noticeDocumentContentType,
        scopeId: input.publicationFormId,
    });

    if (!documentResult.isSuccess) {
        return documentResult;
    }

    return attachOrDiscard(
        input.publicationFormId,
        documentResult.value.documentId,
        fileName,
    );
}

// Claims the column for the document just uploaded. The form is re-read here
// rather than reused from above because rendering is an external call that can
// take tens of seconds, and the other writer may have finished in that window.
// A lost claim deletes the document it uploaded — whose deletion event cleans up
// the blob — so a race costs a wasted render and never an orphan.
async function attachOrDiscard(
    publicationFormId: string,
    documentId: string,
    fileName: string,
): Promise<Result<StoredNoticeDocument>> {
    const form = await publicationFormRepository.findById(publicationFormId);

    if (!form) {
        await discardDocument(documentId);

        return failure({
            kind: failureKind.notFound,
            messageKeyword: keywords.publicationForms.errors.notFound,
            resource: publicationFormId,
        });
    }

    if (form.exportedDocumentId) {
        await discardDocument(documentId);

        return success({ documentId: form.exportedDocumentId, fileName });
    }

    const attachResult = form.attachExportedDocument(documentId);

    if (!attachResult.isSuccess) {
        await discardDocument(documentId);

        return attachResult;
    }

    const updated = await executeInTransaction(() =>
        publicationFormRepository.updateIfUnchanged(form),
    );

    if (updated) {
        return success({ documentId, fileName });
    }

    await discardDocument(documentId);

    const winner =
        await publicationFormReadOnlyRepository.findById(publicationFormId);

    if (winner?.exportedDocumentId) {
        return success({ documentId: winner.exportedDocumentId, fileName });
    }

    // The form changed for some other reason while the document was rendering.
    // Nothing is stored, and the next export request or sweep tries again.
    logger.warn(
        "The published notice document was discarded: its form changed while it was rendering.",
        { publicationFormId },
    );

    return failure({
        kind: failureKind.state,
        messageKeyword: publicationFormExportErrorKeywords(form.formKey)
            .publishedNoticeDocumentSuperseded,
    });
}

// Discarding is best effort: the caller is already returning the outcome of the
// claim, and a deletion that fails must not turn a decided outcome into a
// retryable error that renders and uploads the document all over again. The
// residue is a document row no form points at, which is recoverable; a rendering
// storm is not.
async function discardDocument(documentId: string): Promise<void> {
    try {
        await documentService.deleteById(documentId);
    } catch (error) {
        logger.error(error, "Deleting the discarded notice document failed.", {
            documentId,
        });
    }
}
