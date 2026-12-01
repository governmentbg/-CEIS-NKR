"use client";

import { IconDownload } from "@tabler/icons-react";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { FileTypeIcon } from "@/components/common/file-type-icon";
import { useDownloadFile } from "./use-download-file";

export function FileNameDownloadButton({
    concedentOrganizationId,
    fileEntryId,
    fileName,
}: {
    readonly concedentOrganizationId: string | null;
    readonly fileEntryId: string;
    readonly fileName: string;
}) {
    const t = useTranslator();
    const { isPending, download } = useDownloadFile({
        concedentOrganizationId,
        fileEntryId,
    });

    return (
        <button
            aria-label={`${t(str.contentLibrary.downloadFile.download)} ${fileName}`}
            className="group flex items-center gap-2 font-semibold text-blue-900 hover:underline disabled:pointer-events-none disabled:opacity-60"
            disabled={isPending}
            type="button"
            onClick={download}
        >
            <FileTypeIcon fileName={fileName} />
            {fileName}
            <IconDownload
                aria-hidden
                className="size-4 shrink-0 text-muted-foreground opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
            />
        </button>
    );
}
