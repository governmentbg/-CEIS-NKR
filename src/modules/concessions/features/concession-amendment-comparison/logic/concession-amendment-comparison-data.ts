import type { ConcessionBasicData } from "../../concession";
import type { ConcessionDocumentComparisonItem } from "../../concession-documents";

export interface ConcessionAmendmentComparisonHeaderData {
    readonly concessionName: string;
    readonly publicationNumber: string | null;
    readonly concedentName: string;
}

// Everything the comparison needs, fetched once and shared by both the
// on-screen dialog and the PDF export so neither can read a different snapshot
// of the amendment than the other.
export interface ConcessionAmendmentComparisonData {
    readonly header: ConcessionAmendmentComparisonHeaderData;
    readonly originalBasicData: ConcessionBasicData;
    readonly amendmentBasicData: ConcessionBasicData;
    readonly originalDocuments: readonly ConcessionDocumentComparisonItem[];
    readonly amendmentDocuments: readonly ConcessionDocumentComparisonItem[];
}
