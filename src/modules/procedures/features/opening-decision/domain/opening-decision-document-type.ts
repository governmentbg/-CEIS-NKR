export const OpeningDecisionDocumentType = {
    PreliminaryControl: "PRELIMINARY_CONTROL",
    CouncilApproval: "COUNCIL_APPROVAL",
    ConcedentSignature: "CONCEDENT_SIGNATURE",
} as const;

export type OpeningDecisionDocumentType =
    (typeof OpeningDecisionDocumentType)[keyof typeof OpeningDecisionDocumentType];

export function isValidOpeningDecisionDocumentType(
    value: string,
): value is OpeningDecisionDocumentType {
    return Object.values(OpeningDecisionDocumentType).includes(
        value as OpeningDecisionDocumentType,
    );
}
