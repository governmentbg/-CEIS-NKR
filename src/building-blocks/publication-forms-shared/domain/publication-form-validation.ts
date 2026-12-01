import type { PublicationFormAnswerKey } from "./publication-form-answers";

export type PublicationFormValidationSeverity = "error" | "warning";

export interface PublicationFormValidationIssue {
    readonly severity: PublicationFormValidationSeverity;
    readonly nodeKey?: PublicationFormAnswerKey;
    readonly ruleId: string;
    readonly rawMessage: string;
    readonly messageKey?: string;
    // The label keyword of the field the issue points at, so a report can be
    // listed by field name without its reader resolving the schema. Absent for
    // an issue produced outside the shared evaluator.
    readonly nodeLabelKey?: string;
    // The specification point the offending field is filed under, so a reader
    // can locate it in a form of ~200 fields. Absent where the schema numbers no
    // enclosing section, and for issues produced outside the shared evaluator.
    readonly pointNumber?: string;
}

export interface PublicationFormValidationReport {
    readonly passed: boolean;
    readonly issues: readonly PublicationFormValidationIssue[];
    readonly checkedAt: string;
}
