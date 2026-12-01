import type { PublicationFormValidationSeverity } from "./publication-form-validation";
import type { VisibilityPredicate } from "./publication-form-visibility";

// A constraint that belongs to no single field — "at least one communication
// means must be selected" — and therefore has nowhere to hang as a
// `requiredWhen`. It lives on the schema rather than in the provider so the
// client, which already receives the schema, can evaluate it without a second
// payload.
export interface PublicationFormRule {
    readonly ruleId: string;
    // The condition that must hold for the answers to be valid; an issue is
    // raised when it evaluates false.
    readonly mustHold: VisibilityPredicate;
    readonly messageKey: string;
    // Anchors the issue to a node so it also renders inline against that field.
    // Without one the issue surfaces only in the validation summary.
    readonly anchorNodeId?: string;
    // Evaluated once per materialized instance of this section when set,
    // otherwise once at the form root.
    readonly scopeSectionId?: string;
    // Absent ⇒ error.
    readonly severity?: PublicationFormValidationSeverity;
}
