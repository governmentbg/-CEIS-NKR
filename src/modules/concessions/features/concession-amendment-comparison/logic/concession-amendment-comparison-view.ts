import type { BasicDataFieldDiff, BasicDataListDiff } from "./basic-data-diff";
import type { ConcessionAmendmentComparisonHeaderData } from "./concession-amendment-comparison-data";
import type { DocumentTypeGroupDiff } from "./documents-diff";

// The amendment's notice is deliberately absent: it is a new form at its own
// key rather than a revision of the concession's award notice, so there is no
// earlier version of it to diff against (see
// docs/adr/0013-concession-amendment-publication-forms.md). What an amendment
// changes is its basic data and its documents, which is what the two publish
// gates below compare.
export interface ConcessionAmendmentComparisonView {
    readonly header: ConcessionAmendmentComparisonHeaderData;
    readonly generatedAt: Date;
    readonly basicData: {
        readonly hasChanges: boolean;
        readonly fieldDiffs: readonly BasicDataFieldDiff[];
        readonly listDiffs: readonly BasicDataListDiff[];
    };
    readonly documents: {
        readonly hasChanges: boolean;
        readonly typeGroups: readonly DocumentTypeGroupDiff[];
    };
}
