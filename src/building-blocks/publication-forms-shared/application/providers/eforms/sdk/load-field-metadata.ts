import "server-only";

import type { VisibilityPredicate } from "../../../../domain/publication-form-visibility";
import { vendoredFieldMetadata } from "./generated/field-metadata.generated";

export interface EformsFieldMetadata {
    readonly type: string;
    readonly codeListId?: string;
    readonly maxLength?: number;
    // Unconditionally mandatory for this notice subtype (eForms `mandatory`).
    readonly required?: boolean;
    // Identifier scheme this field owns (type `id`, e.g. "ORG").
    readonly idScheme?: string;
    // Identifier scheme(s) this field references (type `id-ref`, e.g. ["ORG"]).
    readonly idSchemes?: readonly string[];
    // Compiled from the SDK `forbidden` condition: shown only when this holds.
    readonly visibleWhen?: VisibilityPredicate;
    // Compiled from the SDK conditional `mandatory` condition: required when this holds.
    readonly requiredWhen?: VisibilityPredicate;
    // Regex the value must match (SDK `pattern`).
    readonly pattern?: string;
    // Inclusive numeric bounds (SDK `numericRange`).
    readonly min?: number;
    readonly max?: number;
    // Measure field: the companion field holding its `unitCode`.
    readonly unitFieldId?: string;
    // Unit field: the measure field it supplies the `unitCode` for.
    readonly unitOf?: string;
}

// Metadata is keyed by notice subtype as well as SDK version: eForms resolves a
// field's codelist, mandatory flag and forbidden condition per subtype, so
// BT-01-notice offers `legal-basis-19` on the concession notice and
// `legal-basis-32` on the award notice.
export function loadFieldMetadata(
    sdkVersion: string,
    noticeId: string,
    fieldId: string,
): EformsFieldMetadata | null {
    const byField = vendoredFieldMetadata[sdkVersion]?.[noticeId] as
        | Record<string, EformsFieldMetadata>
        | undefined;

    return byField?.[fieldId] ?? null;
}
