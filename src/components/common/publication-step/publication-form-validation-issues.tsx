"use client";

import { formValidationService } from "@/building-blocks/application/forms";
import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import {
    type PublicationFormValidationIssue,
    type PublicationFormValidationReport,
    withPointNumber,
} from "@/building-blocks/publication-forms-shared/domain";
import { Badge } from "@/components/ui/badge";

// The provider reports a rule once per offending node, and for form-level
// rules those entries are indistinguishable — same rule, same message, no node
// key. Collapsing them keeps the list readable and gives every row a stable
// identity.
function dedupeIssues(
    issues: PublicationFormValidationReport["issues"],
): PublicationFormValidationReport["issues"] {
    const byIdentity = new Map<string, PublicationFormValidationIssue>();

    for (const issue of issues) {
        const identity = issueIdentity(issue);

        if (!byIdentity.has(identity)) {
            byIdentity.set(identity, issue);
        }
    }

    return [...byIdentity.values()];
}

function issueIdentity(issue: PublicationFormValidationIssue): string {
    return `${issue.ruleId}|${issue.nodeKey ?? ""}|${issue.rawMessage}`;
}

export function PublicationFormValidationIssues({
    report,
}: {
    readonly report: PublicationFormValidationReport;
}) {
    const t = useTranslator();
    const issues = dedupeIssues(report.issues);

    return (
        <div className="flex flex-col gap-3 rounded-md border border-border p-4">
            <h3 className="font-medium text-sm">
                {t(str.publicationStep.validationIssuesTitle)}
            </h3>
            <ul className="flex flex-col gap-2">
                {issues.map((issue) => {
                    const subject = withPointNumber(
                        issue.nodeLabelKey
                            ? t(issue.nodeLabelKey as Keyword)
                            : "",
                        issue.pointNumber,
                    ).trim();

                    return (
                        <li
                            className="flex flex-col gap-1 text-sm sm:flex-row sm:items-start sm:gap-2"
                            key={issueIdentity(issue)}
                        >
                            <Badge
                                variant={
                                    issue.severity === "error"
                                        ? "destructive"
                                        : "secondary"
                                }
                            >
                                {t(
                                    issue.severity === "error"
                                        ? str.publicationStep
                                              .validationSeverityError
                                        : str.publicationStep
                                              .validationSeverityWarning,
                                )}
                            </Badge>
                            <span className="min-w-0 flex-1 wrap-anywhere">
                                {subject !== "" && (
                                    <span className="font-medium">
                                        {subject}:{" "}
                                    </span>
                                )}
                                {/* An issue with no message keyword comes from the
                                    provider's own validator, whose wording and rule
                                    reference are the only description there is. */}
                                {issue.messageKey ? (
                                    formValidationService.translateErrorMessageKeyword(
                                        issue.messageKey,
                                        t,
                                    )
                                ) : (
                                    <>
                                        {issue.rawMessage}{" "}
                                        <span className="text-muted-foreground text-xs">
                                            ({issue.ruleId})
                                        </span>
                                    </>
                                )}
                            </span>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}
