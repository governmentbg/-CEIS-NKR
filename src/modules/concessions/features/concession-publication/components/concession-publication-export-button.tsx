"use client";

import { PublicationFormExportButton } from "@/components/publication-forms";
import { exportConcessionPublicationPdfAction } from "../application/export-concession-publication-pdf/export-concession-publication-pdf.action";

export function ConcessionPublicationExportButton({
    concessionPublicationId,
    beforeExport,
}: {
    readonly concessionPublicationId: string;
    readonly beforeExport?: () => Promise<boolean>;
}) {
    return (
        <PublicationFormExportButton
            beforeExport={beforeExport}
            exportAction={() =>
                exportConcessionPublicationPdfAction({
                    concessionPublicationId,
                })
            }
        />
    );
}
