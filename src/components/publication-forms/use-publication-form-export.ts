import { useTransition } from "react";
import { toast } from "sonner";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { downloadFileFromUrl } from "@/building-blocks/document-client";
import type { Result } from "@/building-blocks/domain/result";
import type { PublicationFormPdfExport } from "@/building-blocks/publication-forms-shared/domain";
import { downloadPdfPreview } from "@/components/pdf/download-pdf-preview";

export interface UsePublicationFormExportOptions {
    readonly exportAction: () => Promise<Result<PublicationFormPdfExport>>;
    readonly beforeExport?: () => Promise<boolean>;
}

// Runs a publication form's PDF export and hands the result to the browser: a
// stored notice document is downloaded from its URL, a freshly rendered preview
// is saved from its bytes. Shared by every control that offers the export, so a
// button and a menu item behave the same.
export function usePublicationFormExport({
    exportAction,
    beforeExport,
}: UsePublicationFormExportOptions) {
    const t = useTranslator();
    const [isPending, startTransition] = useTransition();

    function exportPdf() {
        startTransition(async () => {
            if (beforeExport && !(await beforeExport())) {
                return;
            }

            const result = await exportAction();

            if (!result.isSuccess) {
                toast.error(t(str.publicationForms.export.failed));

                return;
            }

            if (result.value.kind === "stored") {
                if (!(await downloadFileFromUrl(result.value.downloadUrl))) {
                    toast.error(t(str.publicationForms.export.failed));
                }

                return;
            }

            downloadPdfPreview(
                result.value.fileName,
                result.value.contentBase64,
            );
        });
    }

    return { isPending, exportPdf };
}
