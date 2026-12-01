import type {
    PublicationFormAnswers,
    PublicationFormSchema,
} from "@/building-blocks/publication-forms-shared";
import type { ProcedureBasicData } from "../../procedure";
import type { ProcedureDocumentComparisonItem } from "../../procedure-documents";

export interface ProcedureAmendmentComparisonHeaderData {
    readonly concessionName: string;
    readonly publicationNumber: string | null;
    readonly concedentName: string;
}

// Everything the comparison needs, fetched once and shared by both the
// on-screen dialog and the PDF export so neither can read a different
// snapshot of the amendment than the other.
export interface ProcedureAmendmentComparisonData {
    readonly header: ProcedureAmendmentComparisonHeaderData;
    readonly originalBasicData: ProcedureBasicData;
    readonly amendmentBasicData: ProcedureBasicData;
    /** Null when the original was never published (the amendment invariant makes this unreachable in practice). */
    readonly originalPublicationAnswers: PublicationFormAnswers | null;
    /** Null until the amendment creates its corrigendum. */
    readonly amendmentPublicationAnswers: PublicationFormAnswers | null;
    /** Resolved from the amendment's corrigendum formKey/providerVersion; null alongside amendmentPublicationAnswers. */
    readonly publicationFormSchema: PublicationFormSchema | null;
    readonly originalDocuments: readonly ProcedureDocumentComparisonItem[];
    readonly amendmentDocuments: readonly ProcedureDocumentComparisonItem[];
}
