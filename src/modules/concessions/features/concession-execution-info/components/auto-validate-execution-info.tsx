"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import { formValidationService } from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import {
    PublicationFormStatus,
    type PublicationFormValidationReport,
    parseAnswerKey,
} from "@/building-blocks/publication-forms-shared/domain";
import { NkrMessage } from "@/components/common/nkr-message";
import { PublicationFormValidationIssues } from "@/components/common/publication-step/publication-form-validation-issues";
import { Button, buttonVariants } from "@/components/ui/button";
import { validateConcessionExecutionInfoDraftAction } from "../application/validate-concession-execution-info-draft/validate-concession-execution-info-draft.action";

const publication = str.concessions.executionInfo.publication;

// A plain link styled as a button: the shared button primitive would turn the
// anchor into a role="button", and a jump to another page is a link.
const sectionLinkClassName = buttonVariants({
    color: "blue",
    emphasis: "tertiary",
    size: "sm",
});

export interface ExecutionInfoSectionLink {
    readonly sectionId: string;
    readonly href: string;
    readonly label: string;
}

// Validation moves the status, so a server page must not run it on render:
// this fires the action once on mount for a form that has not passed yet,
// shows the report, and re-reads the page so the publish button unlocks. A
// ReadyToSubmit form is left alone — its checkpoint stands until a save
// changes it — and the manual button remains for a re-run.
export function AutoValidateExecutionInfo({
    executionInfoId,
    sectionIdByNodeId,
    sections,
    status,
}: {
    readonly executionInfoId: string;
    // Which root section each answered node belongs to, so a failing issue can
    // link the officer to the section that fixes it.
    readonly sectionIdByNodeId: Readonly<Record<string, string>>;
    readonly sections: readonly ExecutionInfoSectionLink[];
    readonly status: PublicationFormStatus;
}) {
    const t = useTranslator();
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [report, setReport] =
        useState<PublicationFormValidationReport | null>(null);
    const hasAutoValidated = useRef(false);

    const shouldAutoValidate =
        status === PublicationFormStatus.Draft ||
        status === PublicationFormStatus.PublicationFailed;

    function validate() {
        startTransition(async () => {
            const result = await validateConcessionExecutionInfoDraftAction({
                executionInfoId,
            });

            if (!result.isSuccess) {
                setReport(null);
                formValidationService.showToastError(result.error, t, true);
                return;
            }

            setReport(result.value);

            if (result.value.passed) {
                // A passing validation promotes the form to ReadyToSubmit, so
                // the page has to re-read to unlock publishing.
                router.refresh();
                return;
            }

            toast.error(t(publication.invalid));
        });
    }

    // The ref guards the second mount React's strict mode performs in
    // development, which would otherwise run the action twice.
    // biome-ignore lint/correctness/useExhaustiveDependencies: fires once on mount by design
    useEffect(() => {
        if (!shouldAutoValidate || hasAutoValidated.current) {
            return;
        }

        hasAutoValidated.current = true;
        validate();
    }, []);

    const failingSections = report
        ? sections.filter((section) =>
              report.issues.some(
                  (issue) =>
                      issue.nodeKey !== undefined &&
                      sectionIdByNodeId[
                          parseAnswerKey(issue.nodeKey).nodeId
                      ] === section.sectionId,
              ),
          )
        : [];

    return (
        <div className="flex flex-col gap-4">
            {isPending && report === null && (
                <p className="text-muted-foreground text-sm">
                    {t(publication.validating)}
                </p>
            )}
            {status === PublicationFormStatus.ReadyToSubmit && (
                <NkrMessage description={publication.ready} variant="success" />
            )}
            {report && !report.passed && (
                <div className="flex flex-col gap-3">
                    <p className="text-sm">{t(publication.errorsHeading)}</p>
                    <PublicationFormValidationIssues report={report} />
                    {failingSections.length > 0 && (
                        <ul className="flex flex-wrap gap-2">
                            {failingSections.map((section) => (
                                <li key={section.sectionId}>
                                    <Link
                                        className={sectionLinkClassName}
                                        href={section.href}
                                    >
                                        {t(publication.goToSection, {
                                            section: section.label,
                                        })}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            )}
            <div>
                <Button
                    disabled={isPending}
                    emphasis="secondary"
                    onClick={validate}
                    size="sm"
                    type="button"
                >
                    {t(
                        isPending
                            ? publication.validating
                            : publication.validateButton,
                    )}
                </Button>
            </div>
        </div>
    );
}
