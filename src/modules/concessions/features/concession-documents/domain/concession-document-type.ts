import { ConcessionLaw } from "@/building-blocks/domain/concession-law";

export const ConcessionDocumentType = {
    ContractOriginal: "CONTRACT_ORIGINAL",
    ContractAnnex: "CONTRACT_ANNEX",
    SelectionDecision: "SELECTION_DECISION",
    GrantDecision: "GRANT_DECISION",
    SubcontractingInfo: "SUBCONTRACTING_INFO",
    ContractExecutionInfo: "CONTRACT_EXECUTION_INFO",
    Other: "OTHER",
    TerminationAct: "TERMINATION_ACT",
    HandoverProtocol: "HANDOVER_PROTOCOL",
    TerminationOther: "TERMINATION_OTHER",
    AmendmentAgreement: "AMENDMENT_AGREEMENT",
    AmendmentAgreementAnnex: "AMENDMENT_AGREEMENT_ANNEX",
    AmendmentDirectorateOpinion: "AMENDMENT_DIRECTORATE_OPINION",
    AmendmentRecommendationsReport: "AMENDMENT_RECOMMENDATIONS_REPORT",
    AmendmentDecision: "AMENDMENT_DECISION",
} as const;

export type ConcessionDocumentType =
    (typeof ConcessionDocumentType)[keyof typeof ConcessionDocumentType];

export interface ConcessionDocumentTypeConfig {
    readonly isApplicable: boolean;
    readonly isRequired: boolean;
    readonly isMultiple: boolean;
}

const notApplicable: ConcessionDocumentTypeConfig = {
    isApplicable: false,
    isRequired: false,
    isMultiple: false,
};

const requiredSingle: ConcessionDocumentTypeConfig = {
    isApplicable: true,
    isRequired: true,
    isMultiple: false,
};

const optionalMultiple: ConcessionDocumentTypeConfig = {
    isApplicable: true,
    isRequired: false,
    isMultiple: true,
};

// One legal act per concession or amendment, so a second upload of the same act
// is a new version rather than a sibling — which is what the single-instance
// replace path already does through entries. The amendment acts are never
// required by this matrix: it feeds the award notice's publish gate, where
// neither act can possibly exist yet.
const optionalSingle: ConcessionDocumentTypeConfig = {
    isApplicable: true,
    isRequired: false,
    isMultiple: false,
};

// The law decides which documents a concession may carry, which of them it must
// carry before it is published, and how many of each it may hold. The types the
// source table marks «условно» are plain optional: the condition is a fact about
// the world the registry cannot observe, and isRequired only ever decides the
// publish gate.
//
// A ЗК concession requires the contract alone. The act that awarded it is the
// procedure's signed concessionaire-selection decision, which stays on the
// procedure where it was produced and signed. Of the special laws only ЗВ
// requires its awarding decision; under ЗУЧК and ЗПБ it is optional.
//
// The two ЗК-only amendment types are applicable under ЗК whatever the
// threshold: the source table's «при концесия над прага» is not modelled here,
// because both are optional in any case and the operator judges whether the
// document exists (docs/adr/0012-concession-amendments.md).
export const concessionDocumentTypeConfig: Readonly<
    Record<
        ConcessionLaw,
        Readonly<Record<ConcessionDocumentType, ConcessionDocumentTypeConfig>>
    >
> = {
    [ConcessionLaw.Zk]: {
        [ConcessionDocumentType.ContractOriginal]: requiredSingle,
        [ConcessionDocumentType.ContractAnnex]: optionalMultiple,
        [ConcessionDocumentType.SelectionDecision]: notApplicable,
        [ConcessionDocumentType.GrantDecision]: notApplicable,
        [ConcessionDocumentType.SubcontractingInfo]: optionalMultiple,
        [ConcessionDocumentType.ContractExecutionInfo]: optionalMultiple,
        [ConcessionDocumentType.Other]: optionalMultiple,
        [ConcessionDocumentType.TerminationAct]: optionalMultiple,
        [ConcessionDocumentType.HandoverProtocol]: optionalMultiple,
        [ConcessionDocumentType.TerminationOther]: optionalMultiple,
        [ConcessionDocumentType.AmendmentAgreement]: optionalSingle,
        [ConcessionDocumentType.AmendmentAgreementAnnex]: optionalMultiple,
        [ConcessionDocumentType.AmendmentDirectorateOpinion]: optionalMultiple,
        [ConcessionDocumentType.AmendmentRecommendationsReport]:
            optionalMultiple,
        [ConcessionDocumentType.AmendmentDecision]: optionalSingle,
    },
    [ConcessionLaw.Zuchk]: {
        [ConcessionDocumentType.ContractOriginal]: requiredSingle,
        [ConcessionDocumentType.ContractAnnex]: optionalMultiple,
        [ConcessionDocumentType.SelectionDecision]: optionalSingle,
        [ConcessionDocumentType.GrantDecision]: notApplicable,
        [ConcessionDocumentType.SubcontractingInfo]: optionalMultiple,
        [ConcessionDocumentType.ContractExecutionInfo]: optionalMultiple,
        [ConcessionDocumentType.Other]: optionalMultiple,
        [ConcessionDocumentType.TerminationAct]: optionalMultiple,
        [ConcessionDocumentType.HandoverProtocol]: optionalMultiple,
        [ConcessionDocumentType.TerminationOther]: optionalMultiple,
        [ConcessionDocumentType.AmendmentAgreement]: optionalSingle,
        [ConcessionDocumentType.AmendmentAgreementAnnex]: optionalMultiple,
        [ConcessionDocumentType.AmendmentDirectorateOpinion]: notApplicable,
        [ConcessionDocumentType.AmendmentRecommendationsReport]: notApplicable,
        [ConcessionDocumentType.AmendmentDecision]: optionalSingle,
    },
    [ConcessionLaw.Zpb]: {
        [ConcessionDocumentType.ContractOriginal]: requiredSingle,
        [ConcessionDocumentType.ContractAnnex]: optionalMultiple,
        [ConcessionDocumentType.SelectionDecision]: notApplicable,
        [ConcessionDocumentType.GrantDecision]: optionalSingle,
        [ConcessionDocumentType.SubcontractingInfo]: optionalMultiple,
        [ConcessionDocumentType.ContractExecutionInfo]: optionalMultiple,
        [ConcessionDocumentType.Other]: optionalMultiple,
        [ConcessionDocumentType.TerminationAct]: optionalMultiple,
        [ConcessionDocumentType.HandoverProtocol]: optionalMultiple,
        [ConcessionDocumentType.TerminationOther]: optionalMultiple,
        [ConcessionDocumentType.AmendmentAgreement]: optionalSingle,
        [ConcessionDocumentType.AmendmentAgreementAnnex]: optionalMultiple,
        [ConcessionDocumentType.AmendmentDirectorateOpinion]: notApplicable,
        [ConcessionDocumentType.AmendmentRecommendationsReport]: notApplicable,
        [ConcessionDocumentType.AmendmentDecision]: optionalSingle,
    },
    [ConcessionLaw.Zv]: {
        [ConcessionDocumentType.ContractOriginal]: requiredSingle,
        [ConcessionDocumentType.ContractAnnex]: optionalMultiple,
        [ConcessionDocumentType.SelectionDecision]: requiredSingle,
        [ConcessionDocumentType.GrantDecision]: notApplicable,
        [ConcessionDocumentType.SubcontractingInfo]: optionalMultiple,
        [ConcessionDocumentType.ContractExecutionInfo]: optionalMultiple,
        [ConcessionDocumentType.Other]: optionalMultiple,
        [ConcessionDocumentType.TerminationAct]: optionalMultiple,
        [ConcessionDocumentType.HandoverProtocol]: optionalMultiple,
        [ConcessionDocumentType.TerminationOther]: optionalMultiple,
        [ConcessionDocumentType.AmendmentAgreement]: optionalSingle,
        [ConcessionDocumentType.AmendmentAgreementAnnex]: optionalMultiple,
        [ConcessionDocumentType.AmendmentDirectorateOpinion]: notApplicable,
        [ConcessionDocumentType.AmendmentRecommendationsReport]: notApplicable,
        [ConcessionDocumentType.AmendmentDecision]: optionalSingle,
    },
};

const terminationConcessionDocumentTypes: ReadonlySet<ConcessionDocumentType> =
    new Set([
        ConcessionDocumentType.TerminationAct,
        ConcessionDocumentType.HandoverProtocol,
        ConcessionDocumentType.TerminationOther,
    ]);

export function isTerminationConcessionDocumentType(
    type: ConcessionDocumentType,
): boolean {
    return terminationConcessionDocumentTypes.has(type);
}

// The types that only exist inside an amendment, stated once here rather than
// re-derived at each call site. Attachable while the amendment is a draft and
// read-only history on the original once the amendment is applied back.
const amendmentConcessionDocumentTypes: ReadonlySet<ConcessionDocumentType> =
    new Set([
        ConcessionDocumentType.AmendmentAgreement,
        ConcessionDocumentType.AmendmentAgreementAnnex,
        ConcessionDocumentType.AmendmentDirectorateOpinion,
        ConcessionDocumentType.AmendmentRecommendationsReport,
        ConcessionDocumentType.AmendmentDecision,
    ]);

export function isAmendmentConcessionDocumentType(
    type: ConcessionDocumentType,
): boolean {
    return amendmentConcessionDocumentTypes.has(type);
}

// Inside an amendment, an amendment-type document copied off the original is a
// previous amendment's applied record, not the current amendment's own act: it
// does not satisfy the current amendment's required set, must not swallow the
// upload of the current amendment's act of the same single-instance type, and
// stays deletable like the rest of the merged history.
export function isPreviousAmendmentConcessionDocument(input: {
    readonly type: ConcessionDocumentType;
    readonly sourceConcessionDocumentId: string | null;
    readonly isAmendment: boolean;
}): boolean {
    return (
        input.isAmendment &&
        amendmentConcessionDocumentTypes.has(input.type) &&
        input.sourceConcessionDocumentId !== null
    );
}

// What an amendment must carry before its own notice may be published: the
// допълнително споразумение. The решение/акт is optional under every law. A plain
// set rather than a second flag on the matrix, because the requirement holds
// under all four laws and a per-law field would let the four disagree about a
// fact that does not vary by law.
const amendmentRequiredConcessionDocumentTypes: ReadonlySet<ConcessionDocumentType> =
    new Set([ConcessionDocumentType.AmendmentAgreement]);

export function getRequiredConcessionAmendmentDocumentTypes(): ConcessionDocumentType[] {
    return Object.values(ConcessionDocumentType).filter((type) =>
        amendmentRequiredConcessionDocumentTypes.has(type),
    );
}

// Whether a type is one the concession in hand must carry. Inside an amendment
// the amendment's own required set answers for the amendment types; everywhere
// else the per-law matrix does. Both the delete guard and the presentation read
// this, so the menu and the write path cannot disagree about what may be removed.
export function isRequiredConcessionDocumentType(input: {
    readonly law: ConcessionLaw;
    readonly type: ConcessionDocumentType;
    readonly isAmendment: boolean;
}): boolean {
    const { law, type, isAmendment } = input;

    return isAmendment && amendmentConcessionDocumentTypes.has(type)
        ? amendmentRequiredConcessionDocumentTypes.has(type)
        : concessionDocumentTypeConfig[law][type].isRequired;
}

export function isValidConcessionDocumentType(
    value: string,
): value is ConcessionDocumentType {
    return Object.values(ConcessionDocumentType).includes(
        value as ConcessionDocumentType,
    );
}

export function getConcessionDocumentTypeConfig(
    law: ConcessionLaw,
    type: ConcessionDocumentType,
): ConcessionDocumentTypeConfig {
    return concessionDocumentTypeConfig[law][type];
}

export function getApplicableConcessionDocumentTypes(
    law: ConcessionLaw,
): ConcessionDocumentType[] {
    return Object.values(ConcessionDocumentType).filter(
        (type) => concessionDocumentTypeConfig[law][type].isApplicable,
    );
}

export function getRequiredConcessionDocumentTypes(
    law: ConcessionLaw,
): ConcessionDocumentType[] {
    return Object.values(ConcessionDocumentType).filter(
        (type) => concessionDocumentTypeConfig[law][type].isRequired,
    );
}
