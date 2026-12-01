"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { formValidationService } from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { downloadFileFromUrl } from "@/building-blocks/document-client";
import { getFileDownloadUrlAction } from "../../application/get-file-download-url/get-file-download-url.action";

export function useDownloadFile({
    concedentOrganizationId,
    fileEntryId,
}: {
    readonly concedentOrganizationId: string | null;
    readonly fileEntryId: string;
}) {
    const t = useTranslator();
    const [isPending, startTransition] = useTransition();

    function download() {
        startTransition(async () => {
            const result = await getFileDownloadUrlAction({
                concedentOrganizationId,
                fileEntryId,
            });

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

    return { isPending, download };
}
