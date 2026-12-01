import "server-only";

import {
    getRequestLocale,
    getTranslator,
    str,
} from "@/building-blocks/application/localization";
import { type Result, success } from "@/building-blocks/domain/result";
import { renderPdfToBuffer } from "@/building-blocks/pdf";
import {
    ConcessionAmendmentComparisonPdf,
    type ConcessionAmendmentComparisonPdfChrome,
} from "../../documents/concession-amendment-comparison.pdf";
import { buildConcessionAmendmentComparison } from "../../logic/build-concession-amendment-comparison";
import { getConcessionAmendmentComparisonData } from "../get-concession-amendment-comparison-data/get-concession-amendment-comparison-data";

export interface ConcessionAmendmentComparisonPdfExport {
    readonly fileName: string;
    readonly contentBase64: string;
}

const invalidFileNameCharacters = /[\\/:*?"<>|]/g;

function toFileName(concessionName: string): string {
    const sanitized = concessionName
        .replaceAll(invalidFileNameCharacters, " ")
        .trim();

    return `${sanitized.length > 0 ? sanitized : "concession"}.pdf`;
}

// On demand only — never persisted as a stored Document, since this reads a
// draft-in-progress amendment rather than an official notice of record.
export async function exportConcessionAmendmentComparisonPdf(
    concessionId: string,
): Promise<Result<ConcessionAmendmentComparisonPdfExport>> {
    const dataResult = await getConcessionAmendmentComparisonData(concessionId);

    if (!dataResult.isSuccess) {
        return dataResult;
    }

    const [locale, translate] = await Promise.all([
        getRequestLocale(),
        getTranslator(),
    ]);

    const view = buildConcessionAmendmentComparison(
        dataResult.value,
        locale,
        translate,
        new Date(),
    );

    const chrome: ConcessionAmendmentComparisonPdfChrome = {
        documentTitle: translate(
            str.concessions.amendmentComparison.dialogTitle,
        ),
        generatedAtLabel: translate(
            str.concessions.amendmentComparison.pdf.generatedAtLabel,
        ),
        noChangesLabel: translate(
            str.concessions.amendmentComparison.noChanges,
        ),
        oldValueLabel: translate(
            str.concessions.amendmentComparison.oldValueLabel,
        ),
        newValueLabel: translate(
            str.concessions.amendmentComparison.newValueLabel,
        ),
        basicDataSectionTitle: translate(
            str.concessions.amendmentComparison.basicData.sectionTitle,
        ),
        documentsSectionTitle: translate(
            str.concessions.amendmentComparison.documents.sectionTitle,
        ),
        documentAddedLabel: translate(
            str.concessions.amendmentComparison.documents.addedLabel,
        ),
        documentRemovedLabel: translate(
            str.concessions.amendmentComparison.documents.removedLabel,
        ),
    };

    const buffer = await renderPdfToBuffer(
        ConcessionAmendmentComparisonPdf({ view, chrome }),
    );

    return success({
        fileName: toFileName(view.header.concessionName),
        contentBase64: buffer.toString("base64"),
    });
}
