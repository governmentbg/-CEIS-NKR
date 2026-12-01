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
import { PublicationFormValidationIssues } from "@/components/common/publication-step/publication-form-validation-issues";
import { Button } from "@/components/ui/button";
import { validateConcessionPublicationDraftAction } from "../../application/validate-concession-publication-draft/validate-concession-publication-draft.action";

export function ValidateConcessionPublicationFormButton({
    concessionPublicationId,
    isLotForm = false,
}: {
    readonly concessionPublicationId: string;
    readonly isLotForm?: boolean;
}) {
    const t = useTranslator();
    const copy = isLotForm
        ? str.concessions.publication.lotForm
        : str.concessions.publication;
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [report, setReport] =
        useState<PublicationFormValidationReport | null>(null);

    function validate() {
        startTransition(async () => {
            const result = await validateConcessionPublicationDraftAction({
                concessionPublicationId,
            });

            if (!result.isSuccess) {
                setReport(null);
                formValidationService.showToastError(result.error, t, true);
                return;
            }

            setReport(result.value);

            if (result.value.passed) {
                toast.success(t(copy.valid));
                // A passing validation promotes the form to ReadyToSubmit, so
                // the checklist has to re-read to unlock publishing.
                router.refresh();
                return;
            }

            toast.error(t(copy.invalid));
        });
    }

    return (
        <div className="flex flex-col gap-3">
            {report && !report.passed && report.issues.length > 0 && (
                <PublicationFormValidationIssues report={report} />
            )}
            <div>
                <Button
                    disabled={isPending}
                    emphasis="primary"
                    onClick={validate}
                    size="sm"
                >
                    {t(
                        isPending
                            ? str.concessions.publication.validating
                            : str.concessions.publication.validate,
                    )}
                </Button>
            </div>
        </div>
    );
}
