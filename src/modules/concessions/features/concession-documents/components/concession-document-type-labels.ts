import { type Keyword, str } from "@/building-blocks/application/localization";
import { ConcessionDocumentType } from "../domain/concession-document-type";

const concessionDocumentTypeLabels: Readonly<
    Record<ConcessionDocumentType, Keyword>
> = {
    [ConcessionDocumentType.ContractOriginal]:
        str.concessions.documentType.contractOriginal,
    [ConcessionDocumentType.ContractAnnex]:
        str.concessions.documentType.contractAnnex,
    [ConcessionDocumentType.SelectionDecision]:
        str.concessions.documentType.selectionDecision,
    [ConcessionDocumentType.GrantDecision]:
        str.concessions.documentType.grantDecision,
    [ConcessionDocumentType.SubcontractingInfo]:
        str.concessions.documentType.subcontractingInfo,
    [ConcessionDocumentType.ContractExecutionInfo]:
        str.concessions.documentType.contractExecutionInfo,
    [ConcessionDocumentType.Other]: str.concessions.documentType.other,
    [ConcessionDocumentType.TerminationAct]:
        str.concessions.documentType.terminationAct,
    [ConcessionDocumentType.HandoverProtocol]:
        str.concessions.documentType.handoverProtocol,
    [ConcessionDocumentType.TerminationOther]:
        str.concessions.documentType.terminationOther,
    [ConcessionDocumentType.AmendmentAgreement]:
        str.concessions.documentType.amendmentAgreement,
    [ConcessionDocumentType.AmendmentAgreementAnnex]:
        str.concessions.documentType.amendmentAgreementAnnex,
    [ConcessionDocumentType.AmendmentDirectorateOpinion]:
        str.concessions.documentType.amendmentDirectorateOpinion,
    [ConcessionDocumentType.AmendmentRecommendationsReport]:
        str.concessions.documentType.amendmentRecommendationsReport,
    [ConcessionDocumentType.AmendmentDecision]:
        str.concessions.documentType.amendmentDecision,
};

export function getConcessionDocumentTypeLabel(
    type: ConcessionDocumentType,
): Keyword {
    return concessionDocumentTypeLabels[type];
}

export function findConcessionDocumentTypeLabel(
    value: string,
): Keyword | undefined {
    return concessionDocumentTypeLabels[value as ConcessionDocumentType];
}
