"use client";

import { IconDownload } from "@tabler/icons-react";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { Button } from "@/components/ui/button";
import {
    type UsePublicationFormExportOptions,
    usePublicationFormExport,
} from "./use-publication-form-export";

interface PublicationFormExportButtonProps
    extends UsePublicationFormExportOptions {
    readonly disabled?: boolean;
}

export function PublicationFormExportButton({
    exportAction,
    disabled = false,
    beforeExport,
}: PublicationFormExportButtonProps) {
    const t = useTranslator();
    const { isPending, exportPdf } = usePublicationFormExport({
        exportAction,
        beforeExport,
    });

    return (
        <Button
            disabled={disabled || isPending}
            emphasis="secondary"
            onClick={exportPdf}
            size="sm"
            type="button"
        >
            <IconDownload />
            {t(
                isPending
                    ? str.publicationForms.export.exporting
                    : str.publicationForms.export.action,
            )}
        </Button>
    );
}
