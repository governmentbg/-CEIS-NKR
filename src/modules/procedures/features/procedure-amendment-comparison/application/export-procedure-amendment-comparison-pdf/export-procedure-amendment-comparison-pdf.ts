import "server-only";

import {
    getRequestLocale,
    getTranslator,
    str,
} from "@/building-blocks/application/localization";
import { type Result, success } from "@/building-blocks/domain/result";
import { renderPdfToBuffer } from "@/building-blocks/pdf";
import {
    ProcedureAmendmentComparisonPdf,
    type ProcedureAmendmentComparisonPdfChrome,
} from "../../documents/procedure-amendment-comparison.pdf";
import { buildProcedureAmendmentComparison } from "../../logic/build-procedure-amendment-comparison";
import { getProcedureAmendmentComparisonData } from "../get-procedure-amendment-comparison-data/get-procedure-amendment-comparison-data";

export interface ProcedureAmendmentComparisonPdfExport {
    readonly fileName: string;
    readonly contentBase64: string;
}

const invalidFileNameCharacters = /[\\/:*?"<>|]/g;

function toFileName(concessionName: string): string {
    const sanitized = concessionName
        .replaceAll(invalidFileNameCharacters, " ")
        .trim();

    return `${sanitized.length > 0 ? sanitized : "procedure"}.pdf`;
}

// On demand only — never persisted as a stored Document, since this reads a
// draft-in-progress amendment rather than an official notice of record.
export async function exportProcedureAmendmentComparisonPdf(
    procedureId: string,
): Promise<Result<ProcedureAmendmentComparisonPdfExport>> {
    const dataResult = await getProcedureAmendmentComparisonData(procedureId);

    if (!dataResult.isSuccess) {
        return dataResult;
    }

    const [locale, translate] = await Promise.all([
        getRequestLocale(),
        getTranslator(),
    ]);

    const view = buildProcedureAmendmentComparison(
        dataResult.value,
        locale,
        translate,
        new Date(),
    );

    const chrome: ProcedureAmendmentComparisonPdfChrome = {
        documentTitle: translate(
            str.procedures.amendmentComparison.dialogTitle,
        ),
        generatedAtLabel: translate(
            str.procedures.amendmentComparison.pdf.generatedAtLabel,
        ),
        noChangesLabel: translate(str.procedures.amendmentComparison.noChanges),
        oldValueLabel: translate(
            str.procedures.amendmentComparison.oldValueLabel,
        ),
        newValueLabel: translate(
            str.procedures.amendmentComparison.newValueLabel,
        ),
        basicDataSectionTitle: translate(
            str.procedures.amendmentComparison.basicData.sectionTitle,
        ),
        publicationFormSectionTitle: translate(
            str.procedures.amendmentComparison.publicationForm.sectionTitle,
        ),
        publicationFormNotStarted: translate(
            str.procedures.amendmentComparison.publicationForm.notStarted,
        ),
        documentsSectionTitle: translate(
            str.procedures.amendmentComparison.documents.sectionTitle,
        ),
    };

    const buffer = await renderPdfToBuffer(
        ProcedureAmendmentComparisonPdf({ view, chrome }),
    );

    return success({
        fileName: toFileName(view.header.concessionName),
        contentBase64: buffer.toString("base64"),
    });
}
