import "server-only";

import type { Keyword } from "../../../application/localization";
import { getTranslator } from "../../../application/localization";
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
import { PublicationFormStatus } from "../../domain/publication-form-status";
import {
    type PublicationFormView,
    publicationFormReadOnlyRepository,
} from "../../infrastructure/publication-form-read-only-repository";
import {
    noticeDocumentLocale,
    toNoticeDocumentFileName,
} from "./notice-document-naming";
import { renderNoticePdf } from "./render-notice-pdf";
import { resolveLiveFormAnswers } from "./resolve-form-answers";
import { storePublishedNoticeDocument } from "./store-published-notice-document";

export interface ResolvePublicationFormSnapshotInput {
    readonly publicationFormId: string;
    readonly titleKeyword: Keyword;
    readonly resolver?: PublicationFormBindingResolver;
}

// A published notice resolves to the one document the register keeps, which the
// caller references rather than copies. Anything still being authored is
// rendered fresh, and those bytes are not authoritative: an unpublished eForms
// notice is re-serialized to be rendered, which mints notice identifiers the
// publisher never issued. The discriminant is what lets a caller label the two
// apart.
export type PublicationFormSnapshot =
    | {
          readonly kind: "stored";
          readonly fileName: string;
          readonly documentId: string;
      }
    | {
          readonly kind: "rendered";
          readonly fileName: string;
          readonly content: Buffer;
      };

// Freezes a form as it stands right now, for a caller that must keep it against
// something permanent — a decision document version, which is meaningless
// without the notice it describes. Unlike `exportPublicationFormPdf`, which
// keeps no copy of a preview because the answers behind it can still change,
// this hands the bytes back and leaves storage and lifecycle to the caller.
export async function resolvePublicationFormSnapshot(
    input: ResolvePublicationFormSnapshotInput,
): Promise<Result<PublicationFormSnapshot>> {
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

    const title = translate(input.titleKeyword);
    const fileName = toNoticeDocumentFileName(title);

    if (form.status === PublicationFormStatus.Published) {
        return resolveStoredSnapshot(form, input.titleKeyword, fileName);
    }

    const answers = await resolveLiveFormAnswers(form, input.resolver);

    try {
        const content = await renderNoticePdf({
            answers,
            title,
            translate,
            locale: noticeDocumentLocale,
        });

        return success({ kind: "rendered", fileName, content });
    } catch (error) {
        return reportRenderFailure(error, form);
    }
}

// A published form that has no document yet — because the publishing job
// exhausted its retries — produces it here rather than rendering a second copy,
// so the snapshot references the same bytes the register answers with.
async function resolveStoredSnapshot(
    form: PublicationFormView,
    titleKeyword: Keyword,
    fileName: string,
): Promise<Result<PublicationFormSnapshot>> {
    if (form.exportedDocumentId) {
        return success({
            kind: "stored",
            fileName,
            documentId: form.exportedDocumentId,
        });
    }

    let storeResult: Awaited<ReturnType<typeof storePublishedNoticeDocument>>;

    try {
        storeResult = await storePublishedNoticeDocument({
            publicationFormId: form.id,
            titleKeyword,
        });
    } catch (error) {
        return reportRenderFailure(error, form);
    }

    if (!storeResult.isSuccess) {
        return storeResult;
    }

    return success({
        kind: "stored",
        fileName,
        documentId: storeResult.value.documentId,
    });
}

// Rendering may reach the publisher's own service over HTTP, which makes an
// outage an expected failure rather than a bug — reported as a Result instead of
// thrown, so the caller can refuse to produce a version rather than crash.
function reportRenderFailure(
    error: unknown,
    form: PublicationFormView,
): Result<PublicationFormSnapshot> {
    logger.error(error, "Rendering the publication form snapshot failed.", {
        publicationFormId: form.id,
        formKey: form.formKey,
    });

    return failure({
        kind: failureKind.state,
        messageKeyword: publicationFormExportErrorKeywords(form.formKey)
            .exportServiceError,
    });
}
