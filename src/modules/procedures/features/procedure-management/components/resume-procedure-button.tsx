"use client";

import { IconPlayerPlay } from "@tabler/icons-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { formValidationService } from "@/building-blocks/application/forms";
import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import {
    AwaitingEnrichmentLockTooltip,
    useAwaitingEnrichmentLock,
} from "@/components/common/awaiting-enrichment-lock";
import { NkrConfirmationDialog } from "@/components/dialogs/nkr-confirmation-dialog";
import { Button } from "@/components/ui/button";
// Imported by file path rather than the procedure barrel: that barrel reaches
// server-only modules a client component cannot bundle.
import { resumeProcedureFromSuspensionAction } from "../../procedure/application/resume-procedure-from-suspension/resume-procedure-from-suspension.action";
import type { ResumeProcedureAmendmentOutcome } from "../../procedure/application/resume-procedure-from-suspension/resume-procedure-with-amendment";
import type { ProcedureManagementAmendmentState } from "../application/get-procedure-management-view/procedure-management-rules";

const resume = str.procedures.management.resume;

// The dialog predicts from the amendment state the page was rendered with; the
// toast follows what the server actually did.
const confirmDescriptionKeywords: Record<
    ProcedureManagementAmendmentState["kind"],
    Keyword
> = {
    none: resume.confirm.none,
    draft: resume.confirm.draft,
    pendingPublication: resume.confirm.pendingPublication,
};

const resumedKeywords: Record<ResumeProcedureAmendmentOutcome, Keyword> = {
    created: resume.resumed.created,
    reused: resume.resumed.reused,
    pendingPublication: resume.resumed.pendingPublication,
};

export function ResumeProcedureButton({
    amendmentKind,
    procedureId,
}: {
    readonly amendmentKind: ProcedureManagementAmendmentState["kind"];
    readonly procedureId: string;
}) {
    const t = useTranslator();
    const isLocked = useAwaitingEnrichmentLock();
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const [isPending, startTransition] = useTransition();
    const labelKeyword = isPending ? resume.submitting : resume.trigger;

    function resumeProcedure() {
        startTransition(async () => {
            const result = await resumeProcedureFromSuspensionAction({
                procedureId,
            });

            if (!result.isSuccess) {
                formValidationService.showToastError(result.error, t, true);
                return;
            }

            setOpen(false);
            toast.success(t(resumedKeywords[result.value.outcome]));
            router.refresh();
        });
    }

    return (
        <>
            <AwaitingEnrichmentLockTooltip isLocked={isLocked}>
                <Button
                    color="green"
                    disabled={isPending || isLocked}
                    onClick={() => setOpen(true)}
                    type="button"
                >
                    <IconPlayerPlay />
                    {t(labelKeyword)}
                </Button>
            </AwaitingEnrichmentLockTooltip>
            <NkrConfirmationDialog
                cancel={{ disabled: isPending }}
                confirm={{
                    color: "green",
                    labelKeyword,
                    disabled: isPending,
                    onClick: resumeProcedure,
                }}
                description={confirmDescriptionKeywords[amendmentKind]}
                keywords={[]}
                onOpenChangeAction={setOpen}
                open={open}
                title={resume.title}
            />
        </>
    );
}
