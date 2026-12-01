import "server-only";

import { getTranslator, str } from "@/building-blocks/application/localization";
import {
    applicationLogModuleType,
    applicationLogOperationType,
    prepareCurrentUserOperationLog,
} from "@/building-blocks/application-log";
import { documentService } from "@/building-blocks/document";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { executeInTransactionForResult } from "@/building-blocks/infrastructure/database";
import { hasVisibleRichText, renderPdfToBuffer } from "@/building-blocks/pdf";
import { PreliminaryControlDocumentPdf } from "../../documents/preliminary-control-document.pdf";
import { buildPreliminaryControlDocumentFileName } from "../../documents/preliminary-control-document-file-name";
import type { ProcedureBatchPreliminaryControl } from "../../domain/procedure-batch-preliminary-control";
import type { ProcedureBatchPreliminaryControlDocument } from "../../domain/procedure-batch-preliminary-control-document";
import {
    applyDocumentContent,
    persistAppliedDocumentContent,
} from "../apply-document-content";
import { loadActiveVersion } from "../load-active-version";
import type { PreliminaryControlDocumentContentInput } from "../preliminary-control-document-content.validation";
import { preliminaryControlDocumentTypeKeywords } from "../preliminary-control-document-type-keywords";

// Generate applies Save first, then freezes the resulting version with its PDF.
// The render and upload run before the transaction, so the row lock is never
// held across them; the transaction re-takes the lock and re-checks the
// concurrency token, and the uploaded PDF is removed if anything refuses.
export async function generatePreliminaryControlDocumentUseCase(
    input: PreliminaryControlDocumentContentInput,
): Promise<Result<{ readonly versionId: string }>> {
    if (!hasVisibleRichText(input.htmlContent)) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.preliminaryControl.errors.emptyContent,
        });
    }

    const loadResult = await loadActiveVersion(input, { lockControl: false });
    if (!loadResult.isSuccess) {
        return loadResult;
    }
    const { control, active } = loadResult.value;

    if (active.isFrozen && active.hasHtmlContent(input.htmlContent)) {
        return failure({
            kind: failureKind.state,
            messageKeyword: str.preliminaryControl.errors.alreadyGenerated,
        });
    }

    const appliedResult = applyDocumentContent(active, input.htmlContent);
    if (!appliedResult.isSuccess) {
        return appliedResult;
    }
    const applied = appliedResult.value;
    const version = applied.active;

    const documentResult = await documentService.createGeneratedDocument({
        body: await renderVersionPdf(version),
        name: await buildFileName(control, version),
        contentType: "application/pdf",
        scopeId: control.id,
    });
    if (!documentResult.isSuccess) {
        return documentResult;
    }
    const { documentId } = documentResult.value;

    const writeLog = await prepareCurrentUserOperationLog({
        moduleType: applicationLogModuleType.procedureBatchPreliminaryControl,
        operationType:
            applicationLogOperationType.generateProcedureBatchPreliminaryControlDocument,
    });

    try {
        const result = await executeInTransactionForResult(
            async (): Promise<Result<{ readonly versionId: string }>> => {
                const lockedResult = await loadActiveVersion(input, {
                    lockControl: true,
                });
                if (!lockedResult.isSuccess) {
                    return lockedResult;
                }

                const attachResult = version.attachPdf({
                    documentId,
                    generatedAt: new Date(),
                });
                if (!attachResult.isSuccess) {
                    return attachResult;
                }

                await persistAppliedDocumentContent({
                    ...applied,
                    changed: true,
                });
                await writeLog({
                    preliminaryControlId: control.id,
                    documentType: version.type,
                    versionId: version.id,
                    versionNumber: version.versionNumber,
                    documentId,
                });

                return success({ versionId: version.id });
            },
        );

        if (!result.isSuccess) {
            await documentService.deleteById(documentId);
        }

        return result;
    } catch (error) {
        await documentService.deleteById(documentId);
        throw error;
    }
}

async function renderVersionPdf(
    version: ProcedureBatchPreliminaryControlDocument,
): Promise<Buffer> {
    const t = await getTranslator();

    return renderPdfToBuffer(
        PreliminaryControlDocumentPdf({
            htmlContent: version.htmlContent,
            formatPageFooter: (page) =>
                t(str.preliminaryControl.pdf.pageFooter, page),
        }),
    );
}

async function buildFileName(
    control: ProcedureBatchPreliminaryControl,
    version: ProcedureBatchPreliminaryControlDocument,
): Promise<string> {
    const t = await getTranslator();

    return buildPreliminaryControlDocumentFileName({
        documentTypeName: t(
            preliminaryControlDocumentTypeKeywords[version.type],
        ),
        controlName: control.name,
        versionLabel: t(str.preliminaryControl.pdf.fileNameVersion, {
            number: version.versionNumber,
        }),
    });
}
