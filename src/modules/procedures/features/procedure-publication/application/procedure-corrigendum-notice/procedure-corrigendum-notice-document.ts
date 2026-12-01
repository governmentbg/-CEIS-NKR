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
import { executeInTransaction } from "@/building-blocks/infrastructure/database";
import { logger } from "@/building-blocks/infrastructure/logging";
import { renderPdfToBuffer } from "@/building-blocks/pdf";
import {
    PublicationFormStatus,
    publicationFormReadOnlyRepository,
} from "@/building-blocks/publication-forms-shared";
import { getProcedure, type Procedure } from "../../../procedure";
import { ProcedureCorrigendumNoticePdf } from "../../documents/procedure-corrigendum-notice.pdf";
import {
    type ProcedureCorrigendumNoticeViewModel,
    procedureCorrigendumNoticeFileName,
} from "../../documents/procedure-corrigendum-notice-content";
import type { CorrigendumNoticeDocumentationChanges } from "../../documents/procedure-corrigendum-notice-view-model";
import { ProcedurePublication } from "../../domain/procedure-publication";
import {
    type CorrigendumNoticeSource,
    procedurePublicationReadOnlyRepository,
} from "../../infrastructure/procedure-publication-read-only-repository";
import { procedurePublicationRepository } from "../../infrastructure/procedure-publication-repository";
import {
    buildPreviewProcedureCorrigendumNotice,
    buildPublishedProcedureCorrigendumNotice,
} from "./build-procedure-corrigendum-notice";
import { findCorrigendumNoticeDocumentation } from "./resolve-corrigendum-notice-documentation";

const pdfContentType = "application/pdf";

export interface RenderedCorrigendumNotice {
    readonly fileName: string;
    readonly content: Buffer;
}

export interface StoredCorrigendumNotice {
    readonly fileName: string;
    readonly documentId: string;
}

export interface RenderPreviewCorrigendumNoticeInput {
    readonly procedure: Procedure;
    readonly corrigendum: CorrigendumNoticeSource;
    readonly documentation?: CorrigendumNoticeDocumentationChanges;
}

export async function renderPreviewProcedureCorrigendumNotice(
    input: RenderPreviewCorrigendumNoticeInput,
): Promise<Result<RenderedCorrigendumNotice>> {
    const documentation =
        input.documentation ??
        (await findCorrigendumNoticeDocumentation(
            input.procedure,
            input.corrigendum,
        ));

    const viewModelResult = await buildPreviewProcedureCorrigendumNotice({
        procedure: input.procedure,
        corrigendum: input.corrigendum,
        documentation,
    });

    if (!viewModelResult.isSuccess) {
        return viewModelResult;
    }

    return success({
        fileName: procedureCorrigendumNoticeFileName,
        content: await renderNotice(viewModelResult.value),
    });
}

// Produces the published correction notice and attaches it to its corrigendum,
// once. Called from the document job and from an export of a published
// corrigendum that has none yet, so it is safe to run twice and to lose a race
// with itself. A failure Result is terminal; anything thrown is retried.
export async function storeProcedureCorrigendumNoticeDocument(
    procedurePublicationId: string,
): Promise<Result<StoredCorrigendumNotice>> {
    const corrigendum =
        await procedurePublicationReadOnlyRepository.findCorrigendumNoticeSourceById(
            procedurePublicationId,
        );

    if (!corrigendum) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    if (corrigendum.corrigendumNoticeDocumentId !== null) {
        return success({
            fileName: procedureCorrigendumNoticeFileName,
            documentId: corrigendum.corrigendumNoticeDocumentId,
        });
    }

    const readinessResult = await ensureReadyToStore(corrigendum);
    if (!readinessResult.isSuccess) {
        return readinessResult;
    }

    // The mirrored status trails the form by a queued handler, and the
    // publication moment it stamps is what Раздел III orders the history by.
    if (corrigendum.publishedAt === null) {
        throw new Error(
            `Corrigendum ${corrigendum.id} is published but its publication moment is not stamped yet.`,
        );
    }

    const procedure = await getProcedure(corrigendum.procedureId);
    if (!procedure) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    const documentation = await findCorrigendumNoticeDocumentation(
        procedure,
        corrigendum,
    );

    // Without its decision the notice would silently drop Раздел V.
    if (!documentation) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                str.procedures.errors.corrigendumNoticeDecisionNotFound,
        });
    }

    const viewModelResult = await buildPublishedProcedureCorrigendumNotice({
        procedure,
        corrigendum,
        documentation,
    });

    if (!viewModelResult.isSuccess) {
        return viewModelResult;
    }

    const documentResult = await documentService.createGeneratedDocument({
        body: await renderNotice(viewModelResult.value),
        name: procedureCorrigendumNoticeFileName,
        contentType: pdfContentType,
        scopeId: corrigendum.publicationFormId,
    });

    if (!documentResult.isSuccess) {
        return documentResult;
    }

    const { documentId } = documentResult.value;

    try {
        return await attachOrDiscard(corrigendum.id, documentId);
    } catch (error) {
        await discardDocument(documentId);
        throw error;
    }
}

async function ensureReadyToStore(
    corrigendum: CorrigendumNoticeSource,
): Promise<Result> {
    if (
        !ProcedurePublication.hasCorrigendumNotice(
            corrigendum.formKey,
            corrigendum.kind,
        )
    ) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                keywords.procedures.errors
                    .corrigendumNoticeDocumentNotAttachable,
        });
    }

    const form = await publicationFormReadOnlyRepository.findById(
        corrigendum.publicationFormId,
    );

    if (form?.status !== PublicationFormStatus.Published) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                keywords.publicationForms.errors.invalidStatusTransition,
        });
    }

    if (form.isMigrated) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                keywords.publicationForms.errors.publishedNoticeUnavailable,
        });
    }

    return success();
}

function renderNotice(
    viewModel: ProcedureCorrigendumNoticeViewModel,
): Promise<Buffer> {
    return renderPdfToBuffer(ProcedureCorrigendumNoticePdf({ viewModel }));
}

// The row is re-read because rendering takes time and another writer may have
// attached its own copy meanwhile. A lost claim deletes the upload, so a race
// costs a wasted render and never an orphan.
async function attachOrDiscard(
    procedurePublicationId: string,
    documentId: string,
): Promise<Result<StoredCorrigendumNotice>> {
    const link = await procedurePublicationRepository.findById(
        procedurePublicationId,
    );

    if (!link) {
        await discardDocument(documentId);

        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.procedures.errors.notFound,
        });
    }

    if (link.corrigendumNoticeDocumentId !== null) {
        await discardDocument(documentId);

        return success({
            fileName: procedureCorrigendumNoticeFileName,
            documentId: link.corrigendumNoticeDocumentId,
        });
    }

    const attachResult = link.attachCorrigendumNoticeDocument(documentId);
    if (!attachResult.isSuccess) {
        await discardDocument(documentId);

        return attachResult;
    }

    const attached = await executeInTransaction(() =>
        procedurePublicationRepository.attachCorrigendumNoticeDocumentIfUnset(
            link,
        ),
    );

    if (attached) {
        return success({
            fileName: procedureCorrigendumNoticeFileName,
            documentId,
        });
    }

    await discardDocument(documentId);

    const winner =
        await procedurePublicationReadOnlyRepository.findCorrigendumNoticeSourceById(
            procedurePublicationId,
        );

    if (winner?.corrigendumNoticeDocumentId == null) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                keywords.procedures.errors
                    .corrigendumNoticeDocumentNotAttachable,
        });
    }

    return success({
        fileName: procedureCorrigendumNoticeFileName,
        documentId: winner.corrigendumNoticeDocumentId,
    });
}

async function discardDocument(documentId: string): Promise<void> {
    try {
        await documentService.deleteById(documentId);
    } catch (error) {
        logger.error(error, "procedures.corrigendum-notice.discard-failed", {
            documentId,
        });
    }
}
