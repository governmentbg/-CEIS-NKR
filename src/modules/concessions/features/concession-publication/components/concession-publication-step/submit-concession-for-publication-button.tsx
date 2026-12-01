"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { formValidationService } from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import type { PublicationFormValidationReport } from "@/building-blocks/publication-forms-shared/domain";
import { NkrMessage } from "@/components/common/nkr-message";
import {
    type PublicationDestination,
    PublicationDestinationNotice,
    publicationDestinationDescription,
} from "@/components/common/publication-step/publication-destination-notice";
import { PublicationFormValidationIssues } from "@/components/common/publication-step/publication-form-validation-issues";
import { NkrConfirmationDialog } from "@/components/dialogs/nkr-confirmation-dialog";
import { Button } from "@/components/ui/button";
import { submitConcessionForPublicationAction } from "../../../concession/application/submit-concession-for-publication/submit-concession-for-publication.action";
import { ProcedureBatchNotClosedDialog } from "./procedure-batch-not-closed-dialog";

export function SubmitConcessionForPublicationButton({
    concessionId,
    canPublish,
    destination,
    isFinalize = false,
    procedureBatchHref,
    isProcedureBatchOpen,
}: {
    readonly concessionId: string;
    readonly canPublish: boolean;
    readonly destination: PublicationDestination | null;
    readonly procedureBatchHref: string | null;
    readonly isProcedureBatchOpen: boolean;
    // A ЗПБ/ЗВ Формуляр is финализиран rather than published, and финализирането
    // is irreversible within seconds — no counterparty, no confirmation leg — so
    // the affordance states that and asks once before it acts
    // (docs/adr/0014-zpb-zv-concession-lot-forms.md).
    readonly isFinalize?: boolean;
}) {
    const t = useTranslator();
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [isBatchDialogOpen, setIsBatchDialogOpen] = useState(false);
    const [report, setReport] =
        useState<PublicationFormValidationReport | null>(null);

    const finalizeCopy = str.concessions.publication.finalizeForm;

    function publish() {
        startTransition(async () => {
            const result = await submitConcessionForPublicationAction({
                concessionId,
            });

            setIsDialogOpen(false);

            if (!result.isSuccess) {
                formValidationService.showToastError(result.error, t, true);
                return;
            }

            if (result.value.outcome === "validationFailed") {
                setReport(result.value.validationReport);
                toast.error(
                    t(
                        isFinalize
                            ? str.concessions.publication.lotForm.invalid
                            : str.concessions.publication.invalid,
                    ),
                );
                return;
            }

            setReport(null);

            if (result.value.outcome === "procedureBatchNotClosed") {
                setIsBatchDialogOpen(true);
                return;
            }

            if (result.value.outcome === "notReadyToPublish") {
                // The checklist was rendered from a stale read: re-render it so
                // the operator sees which step regressed.
                toast.error(
                    t(
                        str.concessions.publication.publishing
                            .blockedDescription,
                    ),
                );
                router.refresh();
                return;
            }

            toast.success(
                t(
                    isFinalize
                        ? finalizeCopy.finalized
                        : str.concessions.publication.publishing.published,
                ),
            );
            router.refresh();
        });
    }

    function handlePublishClick() {
        if (isProcedureBatchOpen) {
            setIsBatchDialogOpen(true);
            return;
        }
        setIsDialogOpen(true);
    }

    function handleOpenChange(next: boolean) {
        if (!next && isPending) {
            return;
        }
        setIsDialogOpen(next);
    }

    const pendingKeyword = isFinalize
        ? finalizeCopy.finalizing
        : str.concessions.publication.publishing.publishing;
    const idleKeyword = isFinalize
        ? finalizeCopy.finalize
        : str.concessions.publication.publishing.publish;
    const actionKeyword = isPending ? pendingKeyword : idleKeyword;

    return (
        <div className="flex flex-col gap-4">
            {!canPublish && (
                <NkrMessage
                    description={
                        str.concessions.publication.publishing
                            .blockedDescription
                    }
                    title={str.concessions.publication.publishing.blockedTitle}
                    variant="warning"
                />
            )}
            {report && report.issues.length > 0 && (
                <PublicationFormValidationIssues report={report} />
            )}
            {destination && (
                <PublicationDestinationNotice
                    copy={str.concessions.publication.publishing}
                    destination={destination}
                />
            )}
            <div>
                <Button
                    color="orange"
                    disabled={isPending || !canPublish}
                    onClick={handlePublishClick}
                >
                    {t(actionKeyword)}
                </Button>
            </div>
            <NkrConfirmationDialog
                cancel={{ disabled: isPending }}
                confirm={{
                    disabled: isPending,
                    labelKeyword: actionKeyword,
                    onClick: publish,
                }}
                description={
                    isFinalize
                        ? finalizeCopy.confirmDescription
                        : str.concessions.publication.publishing
                              .confirmDescription
                }
                keywords={
                    destination
                        ? [
                              publicationDestinationDescription(
                                  str.concessions.publication.publishing,
                                  destination,
                              ),
                          ]
                        : []
                }
                onOpenChangeAction={handleOpenChange}
                open={isDialogOpen}
                title={
                    isFinalize
                        ? finalizeCopy.confirmTitle
                        : str.concessions.publication.publishing.confirmTitle
                }
            />
            {procedureBatchHref && (
                <ProcedureBatchNotClosedDialog
                    onOpenChangeAction={setIsBatchDialogOpen}
                    open={isBatchDialogOpen}
                    procedureBatchHref={procedureBatchHref}
                />
            )}
        </div>
    );
}
