import type {
    PublicationFormAnswerKey,
    PublicationFormAnswerValue,
} from "./publication-form-answers";
import type { VisibilityPredicate } from "./publication-form-visibility";

export interface PublicationFormSourceFieldBinding {
    readonly nodeKey: PublicationFormAnswerKey;
    readonly sourceId: string;
    // A binding normally claims its answer even when the source is blank, so
    // the author cannot type past the register (the fix is to complete the
    // register data). Set this when a blank source is not completable there —
    // e.g. the register accepts a value the notice's codelist refuses — and
    // the answer falls back to the author until the source can speak.
    readonly omitWhenEmpty?: boolean;
}

export interface PublicationFormConstantFieldBinding {
    readonly nodeKey: PublicationFormAnswerKey;
    readonly constant: string;
    // The constant holds only while this is met; otherwise the answer is
    // cleared, since the statement does not apply to the form.
    readonly appliesWhen?: VisibilityPredicate;
}

export interface PublicationFormRepeatableBinding {
    readonly sectionId: string;
    readonly parentInstancePath: string;
    readonly nodeId: string;
    readonly sourceId: string;
    readonly constants?: Readonly<Record<string, string>>;
    // As on a field binding, but per row: a blank item leaves that row's answer
    // to the author. Such a binding rides rows another binding of the section
    // fills, so its source must stay index-aligned with that one, blanks
    // included, and it neither sizes the group nor reclaims the author's rows.
    readonly omitWhenEmpty?: boolean;
}

export type PublicationFormFieldBinding =
    | PublicationFormSourceFieldBinding
    | PublicationFormConstantFieldBinding
    | PublicationFormRepeatableBinding;

export interface PublicationFormBoundRepeatable {
    readonly sectionId: string;
    readonly parentInstancePath: string;
    readonly nodeIds: readonly string[];
    readonly count: number;
}

export interface PublicationFormBoundValues {
    readonly values: Record<
        PublicationFormAnswerKey,
        PublicationFormAnswerValue
    >;
    readonly repeatables: readonly PublicationFormBoundRepeatable[];
}

// A resolver may switch some of a definition's bindings off for the form it
// resolves, where one definition serves records that own different data. An
// unbound source does not exist for this form: it is not resolved, merged,
// locked or reported. A blank-tolerant source binds and locks its answer only
// when it resolves a value, and otherwise leaves the answer to the author.
export interface PublicationFormBindingResolver {
    resolve(
        sourceIds: readonly string[],
    ): Promise<Record<string, PublicationFormAnswerValue>>;
    readonly unboundSourceIds?: ReadonlySet<string>;
    readonly blankTolerantSourceIds?: ReadonlySet<string>;
}
