"use client";

import { useState } from "react";

import {
    type Keyword,
    str,
} from "@/building-blocks/application/localization-client";
import { NkrConfirmationDialog } from "@/components/dialogs/nkr-confirmation-dialog";
import { useConsumeSearchParam } from "@/components/hooks/use-consume-search-param";

const amendmentMergeNoticeParam = "fromPublishedAmendment";

// Shown when the concession is reached by publishing its amendment. The published
// notice triggers apply-back, which merges the changes into this concession and
// deletes the amendment, so the operator is brought here instead of being left on
// pages about to 404 and is told the changes land after a wait and a refresh.
function mergeNoticeDescription(
    isEnrichmentWorkingCopy: boolean,
    isLotFormConcession: boolean,
): Keyword {
    if (isEnrichmentWorkingCopy) {
        return str.common.migratedRecord.enrichment
            .workingCopyMergeNoticeDescription;
    }

    return isLotFormConcession
        ? str.concessions.publication.lotForm.amendmentPublishing
              .mergeNoticeDescription
        : str.concessions.publication.amendmentPublishing.mergeNotice
              .description;
}

export function ConcessionAmendmentMergeNotice({
    isEnrichmentWorkingCopy,
    isLotFormConcession,
}: {
    readonly isEnrichmentWorkingCopy: boolean;
    readonly isLotFormConcession: boolean;
}) {
    const [open, setOpen] = useState(true);

    useConsumeSearchParam(amendmentMergeNoticeParam);

    const copy = str.concessions.publication.amendmentPublishing.mergeNotice;

    return (
        <NkrConfirmationDialog
            cancel={{ show: false }}
            confirm={{
                labelKeyword: copy.close,
                onClick: () => setOpen(false),
            }}
            description={mergeNoticeDescription(
                isEnrichmentWorkingCopy,
                isLotFormConcession,
            )}
            keywords={[copy.waitHint]}
            onOpenChangeAction={setOpen}
            open={open}
            title={copy.title}
        />
    );
}
