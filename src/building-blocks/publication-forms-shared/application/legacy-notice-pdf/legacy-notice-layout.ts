// Temporary migration code: this folder is deleted after the production
// migration, with the rest listed in src/workers/legacy-notice-pdfs/.
//
// A layout transcribes one preview page of the old НКР portal (ADR
// migration-0010, "Layouts"). Paths are `/`-separated element names below the
// XML root; inside a list or table they are relative to the repeated element,
// and `.` is the element itself. Literal strings are printed exactly as given,
// with `{currency}` replaced by the notice's currency.

export type LegacyNoticeCurrency = "BGN" | "EUR";

export type LegacyNoticeValueFormat =
    | "text"
    | "name"
    | "codeName"
    | "date"
    | "dateTime"
    | "time"
    | "yesNo"
    | "amount";

export interface LegacyNoticeValue {
    readonly path: string;
    readonly format?: LegacyNoticeValueFormat;
    // The legacy application packed some records into one `|`-separated text
    // ending in `;`; this picks one of its fields.
    readonly field?: number;
    // Separates the texts of a path matching several elements; ", " by default.
    readonly join?: string;
    // Replaces the value's text, for a title the preview derives from a
    // nomenclature. A value missing from the map fails the form.
    readonly map?: Readonly<Record<string, string>>;
}

export type LegacyNoticePart = string | LegacyNoticeValue;

// A path condition holds, by the first option it sets:
// - `differsFrom`: when its value differs from the value at that other path,
//   a missing value counting as empty (an amendment's old and new values);
// - `exists`: when the element is present, even empty;
// - `equals`: when its value is one of these;
// - none: when it has any value.
// An `any` condition holds when one of its conditions does.
export type LegacyNoticeCondition =
    | {
          readonly path: string;
          readonly equals?: readonly string[];
          readonly differsFrom?: string;
          readonly exists?: boolean;
      }
    | { readonly any: readonly LegacyNoticeCondition[] };

export interface LegacyNoticeColumn {
    readonly header: string;
    readonly parts: readonly LegacyNoticePart[];
    readonly empty?: string;
}

export interface LegacyNoticeCell {
    readonly label: string;
    readonly parts: readonly LegacyNoticePart[];
    readonly empty?: string;
}

export type LegacyNoticeBlock =
    | {
          readonly kind: "field";
          readonly label?: string;
          // No parts at all prints only the empty text.
          readonly parts: readonly LegacyNoticePart[];
          readonly inline?: boolean;
          readonly empty?: string;
      }
    | {
          readonly kind: "heading";
          readonly label: string;
      }
    | {
          readonly kind: "list";
          readonly label?: string;
          readonly path: string;
          readonly parts: readonly LegacyNoticePart[];
          readonly number?: string;
          readonly empty?: string;
      }
    | {
          readonly kind: "table";
          readonly label?: string;
          readonly path: string;
          readonly columns: readonly LegacyNoticeColumn[];
          readonly number?: string;
          readonly numberHeader?: string;
          // An empty string keeps a table without rows to its header.
          readonly empty?: string;
      }
    | {
          readonly kind: "grid";
          readonly label?: string;
          readonly cells: readonly LegacyNoticeCell[];
      }
    | {
          readonly kind: "repeat";
          readonly path: string;
          readonly blocks: readonly LegacyNoticeBlock[];
      }
    | {
          readonly kind: "when";
          readonly condition: LegacyNoticeCondition;
          readonly blocks: readonly LegacyNoticeBlock[];
          readonly otherwise?: readonly LegacyNoticeBlock[];
      };

export interface LegacyNoticeSection {
    readonly heading: string;
    readonly blocks: readonly LegacyNoticeBlock[];
    readonly when?: LegacyNoticeCondition;
}

export interface LegacyNoticeLayout {
    readonly name: string;
    readonly emptyText: string;
    // The first line is the notice's title, which also names its file.
    readonly title: readonly (readonly LegacyNoticePart[])[];
    readonly sections: readonly LegacyNoticeSection[];
    // Paths whose values are deliberately not printed, each with everything
    // below it.
    readonly notPrinted: readonly string[];
}
