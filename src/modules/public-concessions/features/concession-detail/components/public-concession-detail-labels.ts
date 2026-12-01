import { type Keyword, str } from "@/building-blocks/application/localization";
import { PublicConcessionLaw } from "../../concession-register";
import {
    PublicConcessionDocumentType,
    PublicConcessionPublicationKind,
    PublicConcessionSubcontractingContractStatus,
} from "../domain/public-concession-detail-query";

// Enum label maps for the detail page's server components. The versions dialog
// keeps its own copy built from the client barrel: the two localization barrels
// are not interchangeable — this one reaches `next/headers`, so it cannot be
// pulled into a client component, and the client one's `str` is undefined on the
// server, which silently renders every label empty rather than failing.

export const publicConcessionLawKeywords: Record<PublicConcessionLaw, Keyword> =
    {
        [PublicConcessionLaw.Zk]: str.concessions.law.zk,
        [PublicConcessionLaw.Zuchk]: str.concessions.law.zuchk,
        [PublicConcessionLaw.Zpb]: str.concessions.law.zpb,
        [PublicConcessionLaw.Zv]: str.concessions.law.zv,
    };

export const publicationKindKeywords: Record<
    PublicConcessionPublicationKind,
    Keyword
> = {
    [PublicConcessionPublicationKind.AwardNotice]:
        str.concessions.publicDetail.publications.awardNotice,
    [PublicConcessionPublicationKind.AmendmentNotice]:
        str.concessions.publicDetail.publications.amendmentNotice,
};

export const publicConcessionDocumentTypeKeywords: Record<
    PublicConcessionDocumentType,
    Keyword
> = {
    [PublicConcessionDocumentType.ContractOriginal]:
        str.concessions.documentType.contractOriginal,
    [PublicConcessionDocumentType.ContractAnnex]:
        str.concessions.documentType.contractAnnex,
    [PublicConcessionDocumentType.SelectionDecision]:
        str.concessions.documentType.selectionDecision,
    [PublicConcessionDocumentType.GrantDecision]:
        str.concessions.documentType.grantDecision,
    [PublicConcessionDocumentType.AmendmentDecision]:
        str.concessions.documentType.amendmentDecision,
    [PublicConcessionDocumentType.AmendmentAgreement]:
        str.concessions.documentType.amendmentAgreement,
    [PublicConcessionDocumentType.AmendmentAgreementAnnex]:
        str.concessions.documentType.amendmentAgreementAnnex,
    [PublicConcessionDocumentType.AmendmentDirectorateOpinion]:
        str.concessions.documentType.amendmentDirectorateOpinion,
    [PublicConcessionDocumentType.AmendmentRecommendationsReport]:
        str.concessions.documentType.amendmentRecommendationsReport,
    [PublicConcessionDocumentType.SubcontractingInfo]:
        str.concessions.documentType.subcontractingInfo,
    [PublicConcessionDocumentType.ContractExecutionInfo]:
        str.concessions.documentType.contractExecutionInfo,
    [PublicConcessionDocumentType.TerminationAct]:
        str.concessions.documentType.terminationAct,
    [PublicConcessionDocumentType.HandoverProtocol]:
        str.concessions.documentType.handoverProtocol,
    [PublicConcessionDocumentType.TerminationOther]:
        str.concessions.documentType.terminationOther,
    [PublicConcessionDocumentType.Other]: str.concessions.documentType.other,
};

export const publicSubcontractingContractStatusKeywords: Record<
    PublicConcessionSubcontractingContractStatus,
    Keyword
> = {
    [PublicConcessionSubcontractingContractStatus.PendingEffective]:
        str.concessions.subcontracting.contractStatus.pendingEffective,
    [PublicConcessionSubcontractingContractStatus.Active]:
        str.concessions.subcontracting.contractStatus.active,
    [PublicConcessionSubcontractingContractStatus.ActivePendingTermination]:
        str.concessions.subcontracting.contractStatus.activePendingTermination,
    [PublicConcessionSubcontractingContractStatus.Fulfilled]:
        str.concessions.subcontracting.contractStatus.fulfilled,
    [PublicConcessionSubcontractingContractStatus.Expired]:
        str.concessions.subcontracting.contractStatus.expired,
    [PublicConcessionSubcontractingContractStatus.Terminated]:
        str.concessions.subcontracting.contractStatus.terminated,
};
