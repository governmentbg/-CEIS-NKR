import "server-only";

import { documentService } from "@/building-blocks/document";
import type { Concession } from "../../../concession";
import {
    buildZpbObjectSentence,
    type ConcessionTerminationInfoConcessionSummary,
    formatSignatureTitle,
} from "../../documents/concession-termination-info-document-content";
import type { ConcessionTerminationBreachingParty } from "../../domain/concession-termination-breaching-party";
import type { ConcessionTerminationInfo } from "../../domain/concession-termination-info";
import type { ConcessionTerminationInfoDocumentStatus } from "../../domain/concession-termination-info-document-status";
import type { ConcessionTerminationInfoStatus } from "../../domain/concession-termination-info-status";
import type { ConcessionTerminationLegalBasis } from "../../domain/concession-termination-legal-basis";
import type { TerminationInfoLaw } from "../../domain/termination-info-law";
import { concessionTerminationInfoDocumentReadOnlyRepository } from "../../infrastructure/concession-termination-info-document-read-only-repository";
import { concessionTerminationInfoRepository } from "../../infrastructure/concession-termination-info-repository";
import { loadConcessionTerminationInfoSummary } from "../concession-termination-info-summary";

export interface ConcessionTerminationInfoDocumentView {
    readonly id: string;
    readonly status: ConcessionTerminationInfoDocumentStatus;
    readonly createdAt: Date;
    readonly updatedAt: Date;
}

export interface ConcessionTerminationInfoRecordView {
    readonly id: string;
    readonly law: TerminationInfoLaw;
    readonly status: ConcessionTerminationInfoStatus;
    readonly depositName: string | null;
    readonly depositSections: string | null;
    readonly resourceType: string | null;
    readonly objectSentence: string;
    readonly terminationDate: Date | null;
    readonly legalBasis: ConcessionTerminationLegalBasis | null;
    readonly otherContractualBasis: string | null;
    readonly additionalInformation: string | null;
    readonly signatoryName: string | null;
    readonly actName: string | null;
    readonly actNumber: string | null;
    readonly actDate: Date | null;
    readonly stateEnterpriseOtherCondition: string | null;
    readonly otherBasis: string | null;
    readonly objectAcceptanceDate: Date | null;
    readonly handoverProtocolNumber: string | null;
    readonly handoverProtocolDate: Date | null;
    readonly breachingParty: ConcessionTerminationBreachingParty | null;
    readonly otherLegalBasis: string | null;
    readonly signedDocumentId: string | null;
    readonly signedDocumentName: string | null;
    readonly publishedAt: Date | null;
}

export interface ConcessionTerminationInfoView {
    readonly concessionId: string;
    readonly concessionSummary: ConcessionTerminationInfoConcessionSummary;
    readonly signatureTitle: string | null;
    readonly terminationInfo: ConcessionTerminationInfoRecordView | null;
    readonly documents: readonly ConcessionTerminationInfoDocumentView[];
}

// Sections I and II are read live from the concession's published notices on
// every render: the published artifact is the signed file, so a stored copy
// would add nothing.
export async function getConcessionTerminationInfoView(
    concession: Concession,
): Promise<ConcessionTerminationInfoView> {
    const [terminationInfo, concessionSummary] = await Promise.all([
        concessionTerminationInfoRepository.findByConcessionId(concession.id),
        loadConcessionTerminationInfoSummary(concession),
    ]);
    const signatureTitle = formatSignatureTitle(concession.concedentName);

    if (!terminationInfo) {
        return {
            concessionId: concession.id,
            concessionSummary,
            signatureTitle,
            terminationInfo: null,
            documents: [],
        };
    }

    const [documents, signedDocument] = await Promise.all([
        concessionTerminationInfoDocumentReadOnlyRepository.findAllByTerminationInfoId(
            terminationInfo.id,
        ),
        terminationInfo.signedDocumentId
            ? documentService.findNameAndScopeById(
                  terminationInfo.signedDocumentId,
              )
            : null,
    ]);

    return {
        concessionId: concession.id,
        concessionSummary,
        signatureTitle,
        terminationInfo: toRecordView(
            terminationInfo,
            concessionSummary,
            signedDocument?.name ?? null,
        ),
        documents,
    };
}

function toRecordView(
    terminationInfo: ConcessionTerminationInfo,
    concessionSummary: ConcessionTerminationInfoConcessionSummary,
    signedDocumentName: string | null,
): ConcessionTerminationInfoRecordView {
    return {
        id: terminationInfo.id,
        law: terminationInfo.law,
        status: terminationInfo.status,
        depositName: terminationInfo.depositName,
        depositSections: terminationInfo.depositSections,
        resourceType: terminationInfo.resourceType,
        objectSentence: buildZpbObjectSentence({
            depositName: terminationInfo.depositName,
            depositSections: terminationInfo.depositSections,
            resourceType: terminationInfo.resourceType,
            municipalities: concessionSummary.municipalities,
            districts: concessionSummary.districts,
        }),
        terminationDate: terminationInfo.terminationDate,
        legalBasis: terminationInfo.legalBasis,
        otherContractualBasis: terminationInfo.otherContractualBasis,
        additionalInformation: terminationInfo.additionalInformation,
        signatoryName: terminationInfo.signatoryName,
        actName: terminationInfo.actName,
        actNumber: terminationInfo.actNumber,
        actDate: terminationInfo.actDate,
        stateEnterpriseOtherCondition:
            terminationInfo.stateEnterpriseOtherCondition,
        otherBasis: terminationInfo.otherBasis,
        objectAcceptanceDate: terminationInfo.objectAcceptanceDate,
        handoverProtocolNumber: terminationInfo.handoverProtocolNumber,
        handoverProtocolDate: terminationInfo.handoverProtocolDate,
        breachingParty: terminationInfo.breachingParty,
        otherLegalBasis: terminationInfo.otherLegalBasis,
        signedDocumentId: terminationInfo.signedDocumentId,
        signedDocumentName,
        publishedAt: terminationInfo.publishedAt,
    };
}
