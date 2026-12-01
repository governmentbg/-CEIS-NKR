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
import { validateProcedurePublicationDraftAction } from "../../application/validate-procedure-publication-draft/validate-procedure-publication-draft.action";

export function ValidatePublicationFormButton({
    procedurePublicationId,
}: {
    readonly procedurePublicationId: string;
}) {
    const t = useTranslator();
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [report, setReport] =
        useState<PublicationFormValidationReport | null>(null);

    function validate() {
        startTransition(async () => {
            const result = await validateProcedurePublicationDraftAction({
                procedurePublicationId,
            });

            if (!result.isSuccess) {
                setReport(null);
                formValidationService.showToastError(result.error, t, true);
                return;
            }

            setReport(result.value);

            if (result.value.passed) {
                toast.success(t(str.procedures.publication.valid));
                // A passing validation promotes the form to ReadyToSubmit, so
                // the checklist has to re-read to unlock publishing.
                router.refresh();
                return;
            }

            toast.error(t(str.procedures.publication.invalid));
        });
    }

    return (
        <div className="flex flex-col gap-3">
            {report && !report.passed && report.issues.length > 0 && (
                <PublicationFormValidationIssues report={report} />
            )}
            <div>
                <Button
                    emphasis="primary"
                    disabled={isPending}
                    onClick={validate}
                    size="sm"
                >
                    {t(
                        isPending
                            ? str.procedures.publication.validating
                            : str.procedures.publication.validate,
                    )}
                </Button>
            </div>
        </div>
    );
}
