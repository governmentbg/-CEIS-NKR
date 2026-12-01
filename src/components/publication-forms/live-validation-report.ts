import {
    evaluatePublicationFormRules,
    type PublicationFormAnswers,
    type PublicationFormSchema,
    type PublicationFormValidationIssue,
    type PublicationFormValidationReport,
} from "@/building-blocks/publication-forms-shared/domain";

function issueIdentity(issue: PublicationFormValidationIssue): string {
    return `${issue.ruleId}#${issue.nodeKey ?? ""}`;
}

// Re-checks a server validation report against the answers as they now stand, so
// an issue disappears the moment its field is fixed instead of after another
// round-trip. Only the issues the server already reported are re-checked: the
// server stays the authority on which rules exist, and an issue the shared
// evaluator cannot reproduce — one from the provider's own validator, which
// carries no message keyword — survives until the next server report.
export function mergeLiveValidationReport(
    schema: PublicationFormSchema,
    answers: PublicationFormAnswers,
    serverReport: PublicationFormValidationReport,
): PublicationFormValidationReport {
    const stillFailing = new Set(
        evaluatePublicationFormRules(schema, answers).issues.map(issueIdentity),
    );
    const issues = serverReport.issues.filter(
        (issue) =>
            issue.messageKey === undefined ||
            stillFailing.has(issueIdentity(issue)),
    );

    return {
        passed: !issues.some((issue) => issue.severity === "error"),
        issues,
        checkedAt: serverReport.checkedAt,
    };
}
