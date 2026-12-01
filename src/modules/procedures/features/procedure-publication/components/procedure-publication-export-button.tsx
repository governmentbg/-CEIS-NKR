"use client";

import { PublicationFormExportButton } from "@/components/publication-forms";
import { exportProcedurePublicationPdfAction } from "../application/export-procedure-publication-pdf/export-procedure-publication-pdf.action";

// Binds this module's export action to the shared button, so the server
// components that list publication forms can render it without passing a
// closure across the boundary.
export function ProcedurePublicationExportButton({
    procedurePublicationId,
}: {
    readonly procedurePublicationId: string;
}) {
    return (
        <PublicationFormExportButton
            exportAction={() =>
                exportProcedurePublicationPdfAction({ procedurePublicationId })
            }
        />
    );
}
