import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { createUuid } from "@/building-blocks/domain/ids";
import { ConcessionTerminationBreachingParty } from "../../domain/concession-termination-breaching-party";
import {
    ConcessionTerminationInfo,
    type ConcessionTerminationInfoProps,
    type ZpbTerminationInfoDataInput,
    type ZuchkTerminationInfoDataInput,
} from "../../domain/concession-termination-info";
import { ConcessionTerminationInfoStatus } from "../../domain/concession-termination-info-status";
import { ConcessionTerminationLegalBasis } from "../../domain/concession-termination-legal-basis";

export const contractSignedOn = new Date("2020-03-10T00:00:00.000Z");

export function buildZpbDataInput(
    overrides: Partial<ZpbTerminationInfoDataInput> = {},
): ZpbTerminationInfoDataInput {
    return {
        depositName: "Находище „Черни връх“",
        depositSections: "Север, Юг",
        resourceType: "строителни материали",
        terminationDate: new Date("2026-05-01T00:00:00.000Z"),
        legalBasis: ConcessionTerminationLegalBasis.TermExpiration,
        otherContractualBasis: null,
        additionalInformation: null,
        signatoryName: "Иван Петров",
        actName: "Заповед",
        actNumber: "РД-16-120",
        actDate: new Date("2026-04-20T00:00:00.000Z"),
        stateEnterpriseOtherCondition: null,
        otherBasis: null,
        objectAcceptanceDate: new Date("2026-05-10T00:00:00.000Z"),
        handoverProtocolNumber: "12",
        handoverProtocolDate: new Date("2026-05-12T00:00:00.000Z"),
        ...overrides,
    };
}

export function buildZuchkDataInput(
    overrides: Partial<ZuchkTerminationInfoDataInput> = {},
): ZuchkTerminationInfoDataInput {
    return {
        terminationDate: new Date("2026-05-01T00:00:00.000Z"),
        legalBasis: ConcessionTerminationLegalBasis.ContractBreach,
        otherContractualBasis: null,
        additionalInformation: null,
        signatoryName: "Мария Иванова",
        breachingParty: ConcessionTerminationBreachingParty.Concessionaire,
        otherLegalBasis: null,
        ...overrides,
    };
}

export function buildTerminationInfo(
    overrides: Partial<ConcessionTerminationInfoProps> = {},
): ConcessionTerminationInfo {
    return new ConcessionTerminationInfo({
        id: createUuid(),
        concessionId: createUuid(),
        law: ConcessionLaw.Zpb,
        status: ConcessionTerminationInfoStatus.Draft,
        depositName: null,
        depositSections: null,
        resourceType: null,
        terminationDate: null,
        legalBasis: null,
        otherContractualBasis: null,
        additionalInformation: null,
        signatoryName: null,
        actName: null,
        actNumber: null,
        actDate: null,
        stateEnterpriseOtherCondition: null,
        otherBasis: null,
        objectAcceptanceDate: null,
        handoverProtocolNumber: null,
        handoverProtocolDate: null,
        breachingParty: null,
        otherLegalBasis: null,
        signedDocumentId: null,
        publishedAt: null,
        updatedAt: new Date("2026-06-01T08:00:00.000Z"),
        ...overrides,
    });
}

// A ЗПБ record saved with `buildZpbDataInput()`, at the given status.
export function buildSavedZpbTerminationInfo(
    status: ConcessionTerminationInfoStatus,
    signedDocumentId: string | null = null,
): ConcessionTerminationInfo {
    const data = buildZpbDataInput();

    return buildTerminationInfo({
        ...data,
        status,
        signedDocumentId,
        publishedAt:
            status === ConcessionTerminationInfoStatus.Published
                ? new Date("2026-06-02T08:00:00.000Z")
                : null,
    });
}
