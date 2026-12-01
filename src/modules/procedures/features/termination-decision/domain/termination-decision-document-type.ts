export const TerminationDecisionDocumentType = {
    CouncilApproval: "COUNCIL_APPROVAL",
    ConcedentSignature: "CONCEDENT_SIGNATURE",
} as const;

export type TerminationDecisionDocumentType =
    (typeof TerminationDecisionDocumentType)[keyof typeof TerminationDecisionDocumentType];

export function isValidTerminationDecisionDocumentType(
    value: string,
): value is TerminationDecisionDocumentType {
    return Object.values(TerminationDecisionDocumentType).includes(
        value as TerminationDecisionDocumentType,
    );
}
