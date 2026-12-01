import type { CultureType } from "../../../../domain/culture-type";
import type {
    PublicationFormConstraints,
    PublicationFormFieldType,
    PublicationFormNomenclatureSource,
    PublicationFormPlaceholder,
} from "../../../domain/publication-form-schema";
import type { PublicationFormValidationSeverity } from "../../../domain/publication-form-validation";
import type { VisibilityPredicate } from "../../../domain/publication-form-visibility";

// The authored JSON shapes under `definitions/<formCode>/<version>.json` and
// `layouts/<formCode>/<version>.pages.json`. They are read only by the
// generator; the application loads the emitted TypeScript instead.

export type BgLocalizedText = Readonly<Record<CultureType, string>>;

export interface BgOptionSource {
    readonly value: string;
    readonly label: BgLocalizedText;
    readonly disabled?: boolean;
    readonly visibleWhen?: VisibilityPredicate;
    readonly printOnly?: boolean;
}

export interface BgNomenclatureSource {
    readonly source: PublicationFormNomenclatureSource;
    readonly cascadeFromNodeId?: string;
}

export interface BgNodeSource {
    readonly id: string;
    readonly fieldType: PublicationFormFieldType;
    readonly label: BgLocalizedText;
    // Declared where the specification numbers a point made of this field alone,
    // which a node id — a field path, never a point — cannot carry implicitly the
    // way a section id does.
    readonly pointNumber?: string;
    readonly hidden?: boolean;
    readonly presetValue?: string;
    readonly options?: readonly BgOptionSource[];
    readonly nomenclature?: BgNomenclatureSource;
    readonly placeholder?: PublicationFormPlaceholder;
    readonly constraints?: PublicationFormConstraints;
    // Names the procedure-side source this field is prefilled from. Declaring it
    // is what makes the generator emit both a binding and a read-only node id,
    // keeping the definition the single authored artifact.
    readonly bindingSourceId?: string;
    // A fixed answer the form states, locked the way a prefilled field is but
    // owing nothing to procedure or concession data. A field with a
    // `visibleWhen` states it only while that holds and is left blank otherwise.
    readonly bindingConstant?: string;
}

export type BgSectionChildSource =
    | { readonly node: string }
    | { readonly section: BgSectionSource };

// Names the procedure-side source whose array fills one column of a repeatable
// group, one row per entry. Several bindings on the same group fill their own
// column from index-aligned arrays (award criteria: the criterion and its
// weight).
export interface BgRepeatableBindingSource {
    readonly nodeId: string;
    readonly sourceId: string;
    // A column the register may legitimately hold blank in some rows (a change
    // row that adds text has nothing «Вместо»): its blanks stay in place so
    // the rows keep their alignment with the column that sizes the group.
    readonly omitWhenEmpty?: boolean;
}

export interface BgSectionSource {
    readonly id: string;
    readonly label: BgLocalizedText;
    // The specification's point number for this section. Only needed where the
    // id is not already the number — a repeatable group carries a semantic id,
    // and the tab layers the UI structure adds are numbered by no specification.
    readonly pointNumber?: string;
    readonly repeatable?: boolean;
    readonly hidden?: boolean;
    readonly readOnly?: boolean;
    readonly maxInstances?: number;
    readonly visibleWhen?: VisibilityPredicate;
    readonly bindings?: readonly BgRepeatableBindingSource[];
    readonly children: readonly BgSectionChildSource[];
}

export interface BgRuleSource {
    readonly ruleId: string;
    readonly mustHold: VisibilityPredicate;
    readonly message: BgLocalizedText;
    readonly anchorNodeId?: string;
    readonly scopeSectionId?: string;
    readonly severity?: PublicationFormValidationSeverity;
}

export interface BgDefinitionSource {
    readonly formKey: string;
    readonly version: string;
    readonly title: string;
    readonly nodes: readonly BgNodeSource[];
    readonly sections: readonly BgSectionSource[];
    readonly rules?: readonly BgRuleSource[];
}

export interface BgPageSource {
    readonly id: string;
    readonly sectionId: string;
    readonly title?: BgLocalizedText;
    readonly tabSectionIds?: readonly string[];
}

export interface BgPageLayoutSource {
    readonly pages: readonly BgPageSource[];
}
