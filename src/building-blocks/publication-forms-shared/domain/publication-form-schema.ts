export type PublicationFormFieldType =
    | "text"
    | "textarea"
    | "select"
    | "combobox"
    | "multiselect"
    | "checkbox"
    | "radio"
    | "date"
    | "time"
    | "number"
    | "amount"
    | "url"
    | "file";

import type { CultureType } from "../../domain/culture-type";
import type { PublicationFormRule } from "./publication-form-rule";
import type { VisibilityPredicate } from "./publication-form-visibility";

export interface PublicationFormOption {
    readonly value: string;
    // Per-locale text (not a translation keyword): option sets come from SDK
    // codelists with thousands of entries, which would bloat the language
    // catalogues shipped to the client if keyed like ordinary keywords.
    readonly label: Readonly<Record<CultureType, string>>;
    readonly disabled?: boolean;
    // The option is offered only while this predicate holds (absent ⇒ always),
    // e.g. a legacy answer only a migrated owner may give. A value whose option
    // is not offered is rejected by validation, not merely hidden.
    readonly visibleWhen?: VisibilityPredicate;
    // Never offered and rejected by validation, yet labelled wherever a stored
    // answer is printed: a value only imported notices hold, such as a legacy
    // subject, that a later correction must still be able to name.
    readonly printOnly?: boolean;
}

export interface PublicationFormConstraints {
    readonly required?: boolean;
    readonly minLength?: number;
    readonly maxLength?: number;
    readonly min?: number;
    readonly max?: number;
    readonly pattern?: string;
    // Compiled from the SDK `forbidden` condition: the node is shown only when
    // this predicate evaluates true (absent ⇒ always visible).
    readonly visibleWhen?: VisibilityPredicate;
    // Compiled from the SDK conditional `mandatory` condition: the node is
    // required only when this predicate evaluates true. Reuses the visibility
    // predicate (both are compiled EFX conditions over the answers).
    readonly requiredWhen?: VisibilityPredicate;
    // Turns a date field's calendar into month/year dropdowns bounded to this
    // range, instead of the default prev/next-only browsing. Offsets are
    // relative to the year the form is rendered in, not authored as absolute
    // years, which would go stale in a committed definition.
    readonly yearRange?: {
        readonly fromYearOffset?: number;
        readonly toYearOffset?: number;
    };
}

// A reference field's options are not a static codelist: they are the entities
// the author has already added elsewhere in the form (e.g. Organisations),
// looked up by the identifier field that owns them and labelled by a caption
// field at the same instance path.
export interface PublicationFormReferenceSource {
    readonly scheme: string;
    readonly identifierNodeId: string;
    readonly labelNodeId?: string;
}

// An amount field holds its numeric value in the node's own key and its currency
// in a companion key (`nodeId`), chosen from `options`. Both must be present for
// the amount to be valid, so the renderer collects them together.
export interface PublicationFormAmountCurrency {
    readonly nodeId: string;
    readonly options: readonly PublicationFormOption[];
}

// A measure's unit of measurement, held in a companion key (`nodeId`) the way
// an amount holds its currency. XSD-mandatory: a measure serialized without a
// `unitCode` is rejected, and the number alone is meaningless.
export interface PublicationFormMeasureUnit {
    readonly nodeId: string;
    readonly options: readonly PublicationFormOption[];
}

export const publicationFormNomenclatureSources = [
    "country",
    "cpv",
    "nuts",
    "district",
    "municipality",
    "settlement",
] as const;

export type PublicationFormNomenclatureSource =
    (typeof publicationFormNomenclatureSources)[number];

// Names a shared nomenclature as the option source instead of shipping the
// options in the schema payload. The renderer reads
// `building-blocks/domain/nomenclatures` directly, which keeps a ~9,400-entry
// CPV list out of the form payload and avoids reaching into another provider's
// vendored codelists.
export interface PublicationFormNomenclature {
    readonly source: PublicationFormNomenclatureSource;
    // Narrows the options by the answer at this node at the same instance path
    // (settlement ← municipality, municipality ← district). Unanswered ⇒ the
    // full list.
    readonly cascadeFromNodeId?: string;
    // Offers only the entries without children: TED's `nuts-lvl3` codelist takes
    // the lowest NUTS level alone, while the picker still shows the regions
    // above it to navigate by.
    readonly leavesOnly?: boolean;
}

export type PublicationFormPlaceholder = "email" | "phone" | "fax";

export interface PublicationFormNode {
    readonly id: string;
    readonly fieldType: PublicationFormFieldType;
    readonly label: string;
    // The point number this field carries in its source specification, set where
    // the specification numbers a point that consists of this field alone (ЗК
    // award notice: "3.1 Вид на процедурата"). Unset for a field the enclosing
    // point merely contains, which reads under its section's number instead.
    readonly pointNumber?: string;
    readonly repeatable: boolean;
    readonly readOnly: boolean;
    // Not rendered as an input; value is system-managed (e.g. an auto-assigned
    // identifier, or an SDK-hidden field).
    readonly hidden?: boolean;
    // The fixed value the SDK prefills into this hidden field (notice-type
    // `_presetValue`). It counts as the field's value for visibility gating and
    // is emitted at serialization whenever the owning group materializes, the
    // way the TED editor prefills it.
    readonly presetValue?: string;
    readonly options?: readonly PublicationFormOption[];
    // When set, options are derived at render time from the current answers.
    readonly referenceOptions?: readonly PublicationFormReferenceSource[];
    // When set, options are read at render time from a shared nomenclature.
    readonly nomenclature?: PublicationFormNomenclature;
    // Present on amount fields: the companion currency selector.
    readonly currency?: PublicationFormAmountCurrency;
    readonly unit?: PublicationFormMeasureUnit;
    readonly placeholder?: PublicationFormPlaceholder;
    readonly constraints?: PublicationFormConstraints;
}

export type PublicationFormChild =
    | { readonly kind: "section"; readonly section: PublicationFormSection }
    | { readonly kind: "node"; readonly nodeId: string };

export interface PublicationFormInstanceIdentity {
    readonly nodeId: string;
    readonly scheme: string;
}

export interface PublicationFormSection {
    readonly id: string;
    readonly label: string;
    // The point number this section carries in its source specification (e.g.
    // "1.3.2"), shown beside the heading so the author can follow the notice's
    // own cross-references ("на адреса, посочен в т. 1.3.2"). Unset where the
    // section is a UI grouping the specification does not number.
    readonly pointNumber?: string;
    readonly repeatable: boolean;
    // Not rendered at all — the section, its wizard step, and every nested field
    // are omitted. Used for parts of the SDK notice this registry does not
    // support (e.g. Group of Lots: concession notices here are single-lot).
    readonly hidden?: boolean;
    // When set, the section — its wizard step and all nested content — is shown
    // only when this predicate holds, mirroring the TED viewer hiding a section
    // until it applies (Change appears only for a corrigendum). Absent ⇒ shown.
    readonly visibleWhen?: VisibilityPredicate;
    // Caps how many instances of a repeatable section the author may add. Set to
    // 1 for entities this registry keeps single (e.g. Lot: single-lot notices),
    // which suppresses the "add" affordance while leaving the section repeatable
    // so its instance path — and therefore serialization — is unchanged.
    readonly maxInstances?: number;
    // How many leading rows the app owns, when a repeatable's first rows stand
    // for fixed entities rather than a list the author manages — the eForms
    // organisation list, whose first rows are the concedent, the review body and
    // (on an award notice) the winner. Those rows are always rendered and never
    // removable: removal renumbers every later row, and both the seeded answers
    // and the technical identifiers other answers reference are addressed by row
    // index, so dropping row 0 silently reassigns every row after it. Rows beyond
    // the count stay the author's to add and remove. Absent ⇒ none.
    readonly structuralInstances?: number;
    // The technical identifier each row of this repeatable carries, when eForms
    // gives the entity one: `nodeId` is the hidden id field, `scheme` its prefix
    // (ORG, LOT, TPO…). A row is allocated one the first time it materializes and
    // keeps it for good, so the identifier names the entity rather than the slot
    // it happens to sit in — see `publication-form-instance-identity.ts`.
    readonly identity?: PublicationFormInstanceIdentity;
    // System-owned section: every row comes from a binding, so the renderer
    // hides add/remove and renders exactly the bound instance count (including
    // zero rows instead of the usual minimum of one).
    readonly readOnly?: boolean;
    readonly children: readonly PublicationFormChild[];
}

export interface PublicationFormSchema {
    readonly formKey: string;
    readonly providerVersion: string;
    readonly sections: readonly PublicationFormSection[];
    readonly nodes: Readonly<Record<string, PublicationFormNode>>;
    // Constraints that span more than one field. Unset on the eForms path,
    // where Schematron plays this role.
    readonly rules?: readonly PublicationFormRule[];
}

export function collectPresetValues(
    schema: PublicationFormSchema,
): Readonly<Record<string, string>> {
    const presets: Record<string, string> = {};

    for (const [nodeId, node] of Object.entries(schema.nodes)) {
        if (node.presetValue != null) {
            presets[nodeId] = node.presetValue;
        }
    }

    return presets;
}
