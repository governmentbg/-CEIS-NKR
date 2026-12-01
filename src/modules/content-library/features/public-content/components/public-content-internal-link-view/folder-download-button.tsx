"use client";

import { IconDownload } from "@tabler/icons-react";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { downloadFileFromUrl } from "@/building-blocks/document-client";
import { Button } from "@/components/ui/button";

export function FolderDownloadButton({
    folderId,
    publicContentItemId,
}: {
    readonly folderId: string;
    readonly publicContentItemId: string;
}) {
    const t = useTranslator();

    function handleClick() {
        void downloadFileFromUrl(
            `/public-content/internal-links/${publicContentItemId}/download?folderId=${folderId}`,
        );
    }

    return (
        <Button
            aria-label={t(str.contentLibrary.downloadFolder.downloadAriaLabel)}
            color="blue"
            emphasis="tertiary"
            size="icon-xs"
            type="button"
            onClick={handleClick}
        >
            <IconDownload aria-hidden="true" />
        </Button>
    );
}
