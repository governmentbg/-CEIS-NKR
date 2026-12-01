"use client";

import { useTransition } from "react";
import { toast } from "sonner";

import { formValidationService } from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { downloadFileFromUrl } from "@/building-blocks/document-client";
import type { Result } from "@/building-blocks/domain/result";

type DecisionDocumentDownloadUrl = {
    readonly url: string;
};

function downloadArchive(archiveUrl: string) {
    void downloadFileFromUrl(archiveUrl);
}

function useDecisionDocumentActions() {
    const t = useTranslator();
    const [isPending, startTransition] = useTransition();

    function generate<TValue>(runAction: () => Promise<Result<TValue>>) {
        startTransition(async () => {
            const result = await runAction();

            if (!result.isSuccess) {
                formValidationService.showToastError(result.error, t, true);
                return;
            }

            toast.success(t(str.signedDocuments.versions.generated));
        });
    }

    function download(
        resolveUrlAction: () => Promise<Result<DecisionDocumentDownloadUrl>>,
    ) {
        startTransition(async () => {
            const result = await resolveUrlAction();

            if (!result.isSuccess) {
                formValidationService.showToastError(result.error, t, true);
                return;
            }

            if (!(await downloadFileFromUrl(result.value.url))) {
                toast.error(t(str.core.documents.downloadFailed));
            }
        });
    }

    return { isPending, generate, download, downloadArchive };
}

export { useDecisionDocumentActions };
