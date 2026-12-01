"use client";

import { IconSend } from "@tabler/icons-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { formValidationService } from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import type { PublicationFormValidationReport } from "@/building-blocks/publication-forms-shared/domain";
import { PublicationFormValidationIssues } from "@/components/common/publication-step/publication-form-validation-issues";
import { NkrConfirmationDialog } from "@/components/dialogs/nkr-confirmation-dialog";
import { Button } from "@/components/ui/button";
import { publishConcessionExecutionInfoAction } from "../application/publish-concession-execution-info/publish-concession-execution-info.action";

const publication = str.concessions.executionInfo.publication;

// Enabled only at the ReadyToSubmit checkpoint, and confirmed once, because
// a published report is immutable. Publishing re-validates regardless: a
// report whose bound values drifted since the checkpoint is refused with the
// report shown here rather than published stale.
export function PublishConcessionExecutionInfoButton({
    canPublish,
    executionInfoId,
}: {
    readonly canPublish: boolean;
    readonly executionInfoId: string;
}) {
    const t = useTranslator();
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [report, setReport] =
        useState<PublicationFormValidationReport | null>(null);

    function publish() {
        startTransition(async () => {
            const result = await publishConcessionExecutionInfoAction({
                executionInfoId,
            });

            setIsDialogOpen(false);

            if (!result.isSuccess) {
                formValidationService.showToastError(result.error, t, true);
                return;
            }

            if (result.value.outcome === "validationFailed") {
                setReport(result.value.validationReport);
                toast.error(t(publication.invalid));
                return;
            }

            setReport(null);
            toast.success(t(publication.publishedToast));
            router.refresh();
        });
    }

    function handleOpenChange(next: boolean) {
        if (!next && isPending) {
            return;
        }
        setIsDialogOpen(next);
    }

    return (
        <div className="flex flex-col gap-4">
            {report && report.issues.length > 0 && (
                <PublicationFormValidationIssues report={report} />
            )}
            <div>
                <Button
                    color="orange"
                    disabled={isPending || !canPublish}
                    onClick={() => setIsDialogOpen(true)}
                    type="button"
                >
                    <IconSend />
                    {t(
                        isPending
                            ? publication.publishing
                            : publication.publishButton,
                    )}
                </Button>
            </div>
            <NkrConfirmationDialog
                cancel={{ disabled: isPending }}
                confirm={{
                    disabled: isPending,
                    labelKeyword: isPending
                        ? publication.publishing
                        : publication.publishButton,
                    onClick: publish,
                }}
                description={publication.confirmDescription}
                keywords={[]}
                onOpenChangeAction={handleOpenChange}
                open={isDialogOpen}
                title={publication.confirmTitle}
            />
        </div>
    );
}
