import "server-only";

import { documentService } from "../../../document";
import {
    auditActorContext,
    executeInTransaction,
} from "../../../infrastructure/database";
import { logger } from "../../../infrastructure/logging";
import {
    type LegacyMigrationReportRow,
    type LegacyNoticeForm,
    legacyNoticePdfReadOnlyRepository,
} from "../../infrastructure/legacy-notice-pdf-repository";
import { publicationFormRepository } from "../../infrastructure/publication-form-repository";
import { noticeDocumentContentType } from "../export/notice-document-naming";
import {
    type LegacyCorrigendumReference,
    type PreparedLegacyNoticeDocument,
    prepareLegacyNotice,
    renderLegacyNoticePdf,
} from "./render-legacy-notice-pdf";

export interface LegacyNoticePdfRun {
    readonly reportRows: readonly LegacyMigrationReportRow[];
    readonly failedFormCount: number;
}

type FormOutcome =
    | { readonly isRendered: true; readonly documentCount: number }
    | {
          readonly isRendered: false;
          readonly reason: string;
          readonly unmappedPaths: readonly string[];
      };

const pageSize = 50;
const concurrency = 4;

// The publication forms are a building block and do not know which module
// published a form as a corrigendum, nor what that module records about it; the
// composition root asks the module. A form `findReferences` does not return is
// not a corrigendum. `attachCorrectionNotice` links a corrigendum's correction
// notice inside the transaction that links its consolidated version, and
// returns false when the module refuses it.
export interface LegacyCorrigenda {
    readonly findReferences: (
        publicationFormIds: readonly string[],
    ) => Promise<readonly LegacyCorrigendumReference[]>;
    readonly attachCorrectionNotice: (
        publicationFormId: string,
        documentId: string,
    ) => Promise<boolean>;
}

export interface GenerateLegacyNoticePdfsInput {
    readonly actorUserId: string;
    readonly corrigenda: LegacyCorrigenda;
}

class AttachRollback extends Error {}

// ADR migration-0010, "The run". Every form is isolated: one that fails leaves
// no document and no link behind, and the run goes on with the next. A
// corrigendum gets both of its documents or neither.
export function generateLegacyNoticePdfs({
    actorUserId,
    corrigenda,
}: GenerateLegacyNoticePdfsInput): Promise<LegacyNoticePdfRun> {
    return auditActorContext.runWithUserId(actorUserId, () =>
        runForAllForms(corrigenda),
    );
}

async function runForAllForms(
    corrigenda: LegacyCorrigenda,
): Promise<LegacyNoticePdfRun> {
    const [skippedCount, eurNoticeIds] = await Promise.all([
        legacyNoticePdfReadOnlyRepository.countWithPdf(),
        legacyNoticePdfReadOnlyRepository.findEurNoticeIds(),
    ]);
    const failedRows: LegacyMigrationReportRow[] = [];
    const unmappedRows: LegacyMigrationReportRow[] = [];
    let renderedCount = 0;
    let afterId: string | null = null;

    for (;;) {
        const forms =
            await legacyNoticePdfReadOnlyRepository.findPageWithoutPdf(
                afterId,
                pageSize,
            );
        const lastForm = forms.at(-1);

        if (!lastForm) {
            break;
        }

        const references = new Map(
            (await corrigenda.findReferences(forms.map((form) => form.id))).map(
                (reference) => [reference.publicationFormId, reference],
            ),
        );

        await forEachConcurrently(forms, async (form) => {
            const outcome = await processForm(
                form,
                references.get(form.id) ?? null,
                corrigenda.attachCorrectionNotice,
            );

            if (outcome.isRendered) {
                renderedCount += outcome.documentCount;
                return;
            }

            failedRows.push(reportRow("failed", form.id, outcome.reason));
            unmappedRows.push(
                ...outcome.unmappedPaths.map((path) =>
                    reportRow("unmapped-path", form.id, path),
                ),
            );
        });

        afterId = lastForm.id;
    }

    return {
        reportRows: [
            {
                section: "rendered",
                subject: null,
                detail: null,
                count: renderedCount,
            },
            {
                section: "skipped",
                subject: null,
                detail: null,
                count: skippedCount,
            },
            ...failedRows,
            ...unmappedRows,
            ...eurNoticeIds.map((id) =>
                reportRow("eur-notice-review", id, null),
            ),
        ],
        failedFormCount: failedRows.length,
    };
}

function reportRow(
    section: string,
    subject: string,
    detail: string | null,
): LegacyMigrationReportRow {
    return { section, subject, detail, count: null };
}

async function processForm(
    form: LegacyNoticeForm,
    corrigendum: LegacyCorrigendumReference | null,
    attachCorrectionNotice: LegacyCorrigenda["attachCorrectionNotice"],
): Promise<FormOutcome> {
    const uploadedIds: string[] = [];

    try {
        const prepared = prepareLegacyNotice({
            xml: form.legacyNoticeXml,
            currency: form.legacyNoticeCurrency,
            corrigendum,
        });

        if (!prepared.isPrintable) {
            return {
                isRendered: false,
                reason: prepared.reason,
                unmappedPaths: prepared.unmappedPaths,
            };
        }

        const exportedId = await uploadDocument(form.id, prepared.exported);
        uploadedIds.push(exportedId);
        const correctionNoticeId = prepared.correctionNotice
            ? await uploadDocument(form.id, prepared.correctionNotice)
            : null;

        if (correctionNoticeId) {
            uploadedIds.push(correctionNoticeId);
        }

        const attachFailure = await attachDocuments({
            formId: form.id,
            exportedId,
            correctionNoticeId,
            attachCorrectionNotice,
        });

        if (attachFailure) {
            await discardDocuments(uploadedIds);
            return failed(attachFailure);
        }

        return { isRendered: true, documentCount: uploadedIds.length };
    } catch (error) {
        await discardDocuments(uploadedIds);

        return failed(error instanceof Error ? error.message : String(error));
    }
}

async function uploadDocument(
    formId: string,
    document: PreparedLegacyNoticeDocument,
): Promise<string> {
    const documentResult = await documentService.createGeneratedDocument({
        body: await renderLegacyNoticePdf(document.model),
        name: document.fileName,
        contentType: noticeDocumentContentType,
        scopeId: formId,
    });

    if (!documentResult.isSuccess) {
        throw new Error("The PDF document could not be created.");
    }

    return documentResult.value.documentId;
}

function failed(reason: string): FormOutcome {
    return { isRendered: false, reason, unmappedPaths: [] };
}

async function attachDocuments({
    formId,
    exportedId,
    correctionNoticeId,
    attachCorrectionNotice,
}: {
    readonly formId: string;
    readonly exportedId: string;
    readonly correctionNoticeId: string | null;
    readonly attachCorrectionNotice: LegacyCorrigenda["attachCorrectionNotice"];
}): Promise<string | null> {
    const form = await publicationFormRepository.findById(formId);

    if (!form) {
        return "The publication form no longer exists.";
    }

    if (!form.attachExportedDocument(exportedId).isSuccess) {
        return "The publication form is not published or already has a document.";
    }

    try {
        await executeInTransaction(async () => {
            if (!(await publicationFormRepository.updateIfUnchanged(form))) {
                throw new AttachRollback(
                    "The publication form changed while its PDF was rendering.",
                );
            }

            if (
                correctionNoticeId &&
                !(await attachCorrectionNotice(formId, correctionNoticeId))
            ) {
                throw new AttachRollback(
                    "The corrigendum's publication refused its correction notice.",
                );
            }
        });

        return null;
    } catch (error) {
        if (error instanceof AttachRollback) {
            return error.message;
        }

        throw error;
    }
}

async function discardDocuments(documentIds: readonly string[]): Promise<void> {
    await Promise.all(documentIds.map(discardDocument));
}

// Best effort, as in the exporter: the form's failure is already decided, and a
// document row no form points at is recoverable.
async function discardDocument(documentId: string): Promise<void> {
    try {
        await documentService.deleteById(documentId);
    } catch (error) {
        logger.error(
            error,
            "Deleting the discarded legacy notice PDF failed.",
            {
                documentId,
            },
        );
    }
}

async function forEachConcurrently<TItem>(
    items: readonly TItem[],
    work: (item: TItem) => Promise<void>,
): Promise<void> {
    let nextIndex = 0;

    async function runWorker(): Promise<void> {
        for (let item = items[nextIndex++]; item; item = items[nextIndex++]) {
            await work(item);
        }
    }

    await Promise.all(
        Array.from({ length: Math.min(concurrency, items.length) }, runWorker),
    );
}
