"use client";

import { IconDownload } from "@tabler/icons-react";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { downloadFileFromUrl } from "@/building-blocks/document-client";
import { Button } from "@/components/ui/button";

// Downloads the closing document through the private route handler, which
// redirects to a presigned URL, so no action round-trip is needed.
export function ProcedureBatchClosingDocument({
    downloadUrl,
}: {
    readonly downloadUrl: string;
}) {
    const t = useTranslator();

    return (
        <div>
            <Button
                color="blue"
                emphasis="tertiary"
                onClick={() => {
                    void downloadFileFromUrl(downloadUrl);
                }}
                size="sm"
                type="button"
            >
                <IconDownload />
                {t(str.procedures.batch.closingDocumentDownload)}
            </Button>
        </div>
    );
}
