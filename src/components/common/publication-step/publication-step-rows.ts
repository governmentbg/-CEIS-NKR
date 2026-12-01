import {
    type Keyword,
    str,
    type Translator,
    translateErrorMessageKeyword,
} from "@/building-blocks/application/localization";
import type { Result, ValidationIssue } from "@/building-blocks/domain/result";

export type StepState = "ready" | "incomplete" | "unavailable";

export interface PublicationStepIssue {
    readonly field: string;
    readonly label: string;
}

export interface PublicationStepRow {
    readonly titleKeyword: Keyword;
    readonly href: string;
    readonly state: StepState;
    readonly message: string | null;
    readonly issues: readonly PublicationStepIssue[];
    /** Rendered under the row; lets a step be unblocked without leaving here. */
    readonly action?: React.ReactNode;
}

export type StepOutcome = Pick<
    PublicationStepRow,
    "state" | "message" | "issues"
>;

/**
 * How a module names the fields its publish validation can flag. The checklist
 * is shared, but the labels are the owning module's: each passes the table its
 * own basic-data form uses, plus the lookup that turns a document type value
 * into its label, so the summary names fields the way the operator saw them.
 */
export interface PublicationStepLabels {
    readonly basicDataFieldLabels: Readonly<Record<string, Keyword>>;
    readonly findDocumentTypeLabel: (value: string) => Keyword | undefined;
}

/** The two messages the publication-form row reports in its own words. */
export interface PublicationFormOutcomeCopy {
    readonly formNotValidated: Keyword;
    readonly formValidated: Keyword;
}

// One entry per offending field, not per issue: the underlying messages are
// generic ("this field is required"), so the field name is the only part that
// tells the operator what to go and fix.
function toFieldIssues(
    issues: readonly ValidationIssue[],
    labels: PublicationStepLabels,
    t: Translator,
): readonly PublicationStepIssue[] {
    const byField = new Map<string, PublicationStepIssue>();

    for (const issue of issues) {
        const field = issue.path.join(".");

        if (field.length === 0 || byField.has(field)) {
            continue;
        }

        // The full path first, so a nested field can be labelled in its own
        // right rather than inheriting its root's label. Missing documents are
        // reported as `["type", <document type>]`, so the type itself carries
        // the label rather than the generic "type" root.
        const labelKeyword =
            labels.basicDataFieldLabels[field] ??
            labels.findDocumentTypeLabel(issue.path[1] as string) ??
            labels.basicDataFieldLabels[issue.path[0] as string];

        byField.set(field, {
            field,
            label: labelKeyword ? t(labelKeyword) : field,
        });
    }

    return [...byField.values()];
}

export function toStepOutcome(
    result: Result,
    labels: PublicationStepLabels,
    t: Translator,
): StepOutcome {
    if (result.isSuccess) {
        return { state: "ready", message: null, issues: [] };
    }

    const issues = toFieldIssues(result.error.issues ?? [], labels, t);

    return {
        state: "incomplete",
        // The per-field list already names what is missing, so the generic
        // summary message would just repeat it.
        message:
            issues.length > 0
                ? null
                : translateErrorMessageKeyword(result.error.messageKeyword, t),
        issues,
    };
}

// The publication form contributes two checks: the form has to exist at all,
// and it has to hold the validated ReadyToSubmit checkpoint. A missing form
// reports its own error; an unvalidated one gets the dedicated hint that
// points the operator at the validate action on the row.
export function toPublicationFormOutcome(
    result: Result<{ readonly readyToSubmit: Result }>,
    labels: PublicationStepLabels,
    copy: PublicationFormOutcomeCopy,
    t: Translator,
): StepOutcome {
    if (!result.isSuccess) {
        return toStepOutcome(result, labels, t);
    }

    if (!result.value.readyToSubmit.isSuccess) {
        return {
            state: "incomplete",
            message: t(copy.formNotValidated),
            issues: [],
        };
    }

    return {
        state: "ready",
        message: t(copy.formValidated),
        issues: [],
    };
}

export function stepStateKeyword(state: StepState): Keyword {
    switch (state) {
        case "ready":
            return str.publicationStep.stepReady;
        case "incomplete":
            return str.publicationStep.stepIncomplete;
        case "unavailable":
            return str.publicationStep.stepUnavailable;
    }
}

export function stepStateBadgeVariant(
    state: StepState,
): "success" | "destructive" | "secondary" {
    switch (state) {
        case "ready":
            return "success";
        case "incomplete":
            return "destructive";
        case "unavailable":
            return "secondary";
    }
}
