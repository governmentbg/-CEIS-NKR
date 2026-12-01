"use client";

import { useState } from "react";

import { str } from "@/building-blocks/application/localization-client";
import { NkrConfirmationDialog } from "@/components/dialogs/nkr-confirmation-dialog";
import { useConsumeSearchParam } from "@/components/hooks/use-consume-search-param";

const amendmentMergeNoticeParam = "fromPublishedAmendment";

// Shown when the procedure is reached by publishing its amendment. The published
// corrigendum triggers apply-back, which merges the changes into this procedure
// and deletes the amendment, so the operator is brought here instead of being left
// on pages about to 404 and is told the changes land after a wait and a refresh.
export function ProcedureAmendmentMergeNotice() {
    const [open, setOpen] = useState(true);

    useConsumeSearchParam(amendmentMergeNoticeParam);

    const copy = str.procedures.publication.amendmentPublishing.mergeNotice;

    return (
        <NkrConfirmationDialog
            cancel={{ show: false }}
            confirm={{
                labelKeyword: copy.close,
                onClick: () => setOpen(false),
            }}
            description={copy.description}
            keywords={[copy.waitHint]}
            onOpenChangeAction={setOpen}
            open={open}
            title={copy.title}
        />
    );
}
