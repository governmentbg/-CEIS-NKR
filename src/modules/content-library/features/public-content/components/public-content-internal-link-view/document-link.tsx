"use client";

import { IconDownload } from "@tabler/icons-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { formValidationService } from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { downloadFileFromUrl } from "@/building-blocks/document-client";
import { FileTypeIcon } from "@/components/common/file-type-icon";
import { Button } from "@/components/ui/button";
import { getPublicFolderFileDownloadUrl } from "../../application/get-public-folder-file-download-url/get-public-folder-file-download-url";
import { getPublicInternalFileLinkDownloadUrl } from "../../application/get-public-internal-file-link-download-url/get-public-internal-file-link-download-url";

export function DocumentLink({
    documentId,
    folderId,
    name,
    publicContentItemId,
}: {
    readonly documentId: string;
    readonly folderId: string | null;
    readonly name: string;
    readonly publicContentItemId: string;
}) {
    const t = useTranslator();
    const [isPending, startTransition] = useTransition();

    function handleClick() {
        startTransition(async () => {
            const result = folderId
                ? await getPublicFolderFileDownloadUrl({
                      documentId,
                      folderId,
                      publicContentItemId,
                  })
                : await getPublicInternalFileLinkDownloadUrl(
                      publicContentItemId,
                  );

            if (!result.isSuccess) {
                toast.error(
                    formValidationService.translateErrorMessageKeyword(
                        result.error.messageKeyword,
                        t,
                    ),
                );
                return;
            }

            if (!(await downloadFileFromUrl(result.value.url))) {
                toast.error(t(str.core.documents.downloadFailed));
            }
        });
    }

    return (
        <div className="flex items-center gap-2 rounded-lg px-3 py-2">
            <span className="flex flex-1 items-center gap-2">
                <FileTypeIcon fileName={name} />
                {name}
            </span>
            <Button
                aria-label={t(str.contentLibrary.downloadFile.download)}
                color="blue"
                disabled={isPending}
                emphasis="tertiary"
                size="icon-xs"
                type="button"
                onClick={handleClick}
            >
                <IconDownload aria-hidden="true" />
            </Button>
        </div>
    );
}
