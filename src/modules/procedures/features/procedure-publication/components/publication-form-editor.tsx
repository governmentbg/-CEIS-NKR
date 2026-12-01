"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";

import { formValidationService } from "@/building-blocks/application/forms";
import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import {
    isPublicationFormEditable,
    type PublicationFormAnswers,
    PublicationFormStatus,
    type PublicationFormValidationReport,
    type PublicationFormVisualModel,
} from "@/building-blocks/publication-forms-shared/domain";
import { PublicationFormValidationIssues } from "@/components/common/publication-step/publication-form-validation-issues";
import {
    mergeLiveValidationReport,
    PublicationFormExportButton,
    PublicationFormRenderer,
    toValidationFormError,
} from "@/components/publication-forms";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { exportProcedurePublicationPdfAction } from "../application/export-procedure-publication-pdf/export-procedure-publication-pdf.action";
import { saveProcedurePublicationDraftAction } from "../application/save-procedure-publication-draft/save-procedure-publication-draft.action";
import { submitProcedurePublicationAction } from "../application/submit-procedure-publication/submit-procedure-publication.action";
import { validateProcedurePublicationDraftAction } from "../application/validate-procedure-publication-draft/validate-procedure-publication-draft.action";

interface PublicationFormEditorProps {
    readonly procedurePublicationId: string;
    readonly status: PublicationFormStatus;
    readonly statusKeyword: Keyword;
    readonly model: PublicationFormVisualModel;
}

export function PublicationFormEditor({
    procedurePublicationId,
    status,
    statusKeyword,
    model,
}: PublicationFormEditorProps) {
    const t = useTranslator();
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [answers, setAnswers] = useState<PublicationFormAnswers>(
        model.answers,
    );
    const [report, setReport] =
        useState<PublicationFormValidationReport | null>(null);

    // Nothing is raised while the form is merely being filled. Once the server
    // has reported, its issues are re-checked here on every edit, so a fixed
    // field clears immediately instead of waiting for the next validate.
    const liveReport = useMemo(
        () =>
            report
                ? mergeLiveValidationReport(model.schema, answers, report)
                : null,
        [report, model.schema, answers],
    );

    const validationError = useMemo(
        () => (liveReport ? toValidationFormError(liveReport) : null),
        [liveReport],
    );

    const isEditable = isPublicationFormEditable(status);

    function save() {
        startTransition(async () => {
            const result = await saveProcedurePublicationDraftAction({
                procedurePublicationId,
                answers,
            });

            if (result.isSuccess) {
                toast.success(t(str.publicationForms.saved));
            } else {
                formValidationService.showToastError(result.error, t, true);
            }
        });
    }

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
            } else {
                toast.error(t(str.procedures.publication.invalid));
            }
        });
    }

    function submit() {
        startTransition(async () => {
            const result = await submitProcedurePublicationAction({
                procedurePublicationId,
            });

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
            toast.success(t(str.procedures.publication.submitted));
            router.refresh();
        });
    }

    return (
        <div className="flex flex-col gap-6">
            <div className="flex items-center gap-2">
                <span className="text-muted-foreground text-sm">
                    {t(str.publicationForms.statusLabel)}
                </span>
                <Badge
                    variant={
                        status === PublicationFormStatus.PublicationFailed
                            ? "destructive"
                            : "secondary"
                    }
                >
                    {t(statusKeyword)}
                </Badge>
            </div>
            <PublicationFormRenderer
                schema={model.schema}
                pageLayout={model.pageLayout}
                readOnlyNodeKeys={model.readOnlyNodeKeys}
                boundFieldSources={model.boundFieldSources}
                answers={model.answers}
                error={validationError}
                disabled={!isEditable}
                onAnswersChange={setAnswers}
            />
            {liveReport && liveReport.issues.length > 0 && (
                <PublicationFormValidationIssues report={liveReport} />
            )}
            <div className="flex flex-wrap gap-2">
                <Button
                    emphasis="secondary"
                    disabled={isPending}
                    onClick={validate}
                >
                    {t(
                        isPending
                            ? str.procedures.publication.validating
                            : str.procedures.publication.validate,
                    )}
                </Button>
                <Button disabled={isPending || !isEditable} onClick={save}>
                    {t(
                        isPending
                            ? str.procedures.publication.saving
                            : str.procedures.publication.save,
                    )}
                </Button>
                <Button
                    color="orange"
                    disabled={isPending || !isEditable}
                    onClick={submit}
                >
                    {t(
                        isPending
                            ? str.procedures.publication.submitting
                            : str.procedures.publication.submit,
                    )}
                </Button>
                <PublicationFormExportButton
                    disabled={isPending}
                    exportAction={() =>
                        exportProcedurePublicationPdfAction({
                            procedurePublicationId,
                        })
                    }
                />
            </div>
        </div>
    );
}
