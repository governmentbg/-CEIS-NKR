"use client";

import { useTransition } from "react";
import { toast } from "sonner";

import { formValidationService } from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { downloadFileFromUrl } from "@/building-blocks/document-client";
import { getComplaintDocumentDownloadUrlAction } from "../application/get-complaint-document-download-url/get-complaint-document-download-url.action";
import type { ComplaintDocumentField } from "../domain/complaint-document";

export function useComplaintDocumentDownload(procedureComplaintId: string) {
    const t = useTranslator();
    const [isDownloading, startDownload] = useTransition();

    function download(
        documentField: ComplaintDocumentField,
        documentId?: string,
    ) {
        startDownload(async () => {
            const result = await getComplaintDocumentDownloadUrlAction({
                procedureComplaintId,
                documentField,
                documentId,
            });

            if (!result.isSuccess) {
                formValidationService.showToastError(result.error, t, true);
                return;
            }

            if (!(await downloadFileFromUrl(result.value.url))) {
                toast.error(t(str.core.documents.downloadFailed));
            }
        });
    }

    return { isDownloading, download };
}
