import { type Keyword, str } from "@/building-blocks/application/localization";
import { ProcedureDocumentType } from "../domain/procedure-document-type";

const procedureDocumentTypeLabels: Readonly<
    Record<ProcedureDocumentType, Keyword>
> = {
    [ProcedureDocumentType.ConcessionDocumentation]:
        str.procedures.documents.types.concessionDocumentation,
    [ProcedureDocumentType.DocumentationAnnexes]:
        str.procedures.documents.types.documentationAnnexes,
    [ProcedureDocumentType.AmendedDocumentation]:
        str.procedures.documents.types.amendedDocumentation,
    [ProcedureDocumentType.AmendedDocumentationAnnexes]:
        str.procedures.documents.types.amendedDocumentationAnnexes,
    [ProcedureDocumentType.ConcessionJustification]:
        str.procedures.documents.types.concessionJustification,
    [ProcedureDocumentType.ClarificationsAndInfo]:
        str.procedures.documents.types.clarificationsAndInfo,
    [ProcedureDocumentType.SubmittedComplaints]:
        str.procedures.documents.types.submittedComplaints,
    [ProcedureDocumentType.ComplaintDecisions]:
        str.procedures.documents.types.complaintDecisions,
    [ProcedureDocumentType.ProcedureReport]:
        str.procedures.documents.types.procedureReport,
    [ProcedureDocumentType.Other]: str.procedures.documents.types.other,
};

export function getProcedureDocumentTypeLabel(
    type: ProcedureDocumentType,
): Keyword {
    return procedureDocumentTypeLabels[type];
}

export function findProcedureDocumentTypeLabel(
    value: string,
): Keyword | undefined {
    return procedureDocumentTypeLabels[value as ProcedureDocumentType];
}
