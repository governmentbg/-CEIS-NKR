"use client";

import { PublicationFormExportButton } from "@/components/publication-forms";
import { exportConcessionExecutionInfoPdfAction } from "../application/export-concession-execution-info-pdf/export-concession-execution-info-pdf.action";

export function ConcessionExecutionInfoExportButton({
    executionInfoId,
    beforeExport,
}: {
    readonly executionInfoId: string;
    readonly beforeExport?: () => Promise<boolean>;
}) {
    return (
        <PublicationFormExportButton
            beforeExport={beforeExport}
            exportAction={() =>
                exportConcessionExecutionInfoPdfAction({ executionInfoId })
            }
        />
    );
}
