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
import { publishProcedureAction } from "../../../procedure/application/publish-procedure/publish-procedure.action";

export function PublishProcedureButton({
    procedureId,
    canPublish,
    destination,
}: {
    readonly procedureId: string;
    readonly canPublish: boolean;
    readonly destination: PublicationDestination;
}) {
    const t = useTranslator();
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [report, setReport] =
        useState<PublicationFormValidationReport | null>(null);

    function publish() {
        startTransition(async () => {
            const result = await publishProcedureAction({ procedureId });

            setIsDialogOpen(false);

            if (!result.isSuccess) {
                formValidationService.showToastError(result.error, t, true);
                return;
            }

            if (result.value.outcome === "validationFailed") {
                setReport(result.value.validationReport);
                toast.error(t(str.procedures.publication.invalid));
                return;
            }

            setReport(null);

            if (result.value.outcome === "notReadyToPublish") {
                // The checklist was rendered from a stale read: re-render it so
                // the operator sees which step regressed.
                toast.error(
                    t(str.procedures.publication.publishing.blockedDescription),
                );
                router.refresh();
                return;
            }

            toast.success(t(str.procedures.publication.publishing.published));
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
            {!canPublish && (
                <NkrMessage
                    description={
                        str.procedures.publication.publishing.blockedDescription
                    }
                    title={str.procedures.publication.publishing.blockedTitle}
                    variant="warning"
                />
            )}
            {report && report.issues.length > 0 && (
                <PublicationFormValidationIssues report={report} />
            )}
            <PublicationDestinationNotice
                copy={str.procedures.publication.publishing}
                destination={destination}
            />
            <div>
                <Button
                    color="orange"
                    disabled={isPending || !canPublish}
                    onClick={() => setIsDialogOpen(true)}
                >
                    {t(
                        isPending
                            ? str.procedures.publication.publishing.publishing
                            : str.procedures.publication.publishing.publish,
                    )}
                </Button>
            </div>
            <NkrConfirmationDialog
                cancel={{ disabled: isPending }}
                confirm={{
                    disabled: isPending,
                    labelKeyword: isPending
                        ? str.procedures.publication.publishing.publishing
                        : str.procedures.publication.publishing.publish,
                    onClick: publish,
                }}
                description={
                    str.procedures.publication.publishing.confirmDescription
                }
                keywords={[
                    publicationDestinationDescription(
                        str.procedures.publication.publishing,
                        destination,
                    ),
                ]}
                onOpenChangeAction={handleOpenChange}
                open={isDialogOpen}
                title={str.procedures.publication.publishing.confirmTitle}
            />
        </div>
    );
}
