import "server-only";

import { renderPdfToBuffer } from "@/building-blocks/pdf";
import { ProcedureBatchClosingReportDocumentPdf } from "../documents/procedure-batch-closing-report-document.pdf";
import { buildClosingReportDocument } from "../documents/procedure-batch-closing-report-document-content";
import type { ProcedureBatchClosingReportAnswers } from "../domain/procedure-batch-closing-report";
import type { ClosingReportSource } from "./closing-report-source";

export function renderClosingReportPdf(
    source: ClosingReportSource,
    answers: ProcedureBatchClosingReportAnswers,
): Promise<Buffer> {
    return renderPdfToBuffer(
        ProcedureBatchClosingReportDocumentPdf({
            model: buildClosingReportDocument(source, answers),
        }),
    );
}
