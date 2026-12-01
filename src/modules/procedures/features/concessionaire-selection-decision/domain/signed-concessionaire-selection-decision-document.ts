export const signedConcessionaireSelectionDecisionAllowedContentTypes = [
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
] as const;

export type SignedConcessionaireSelectionDecisionAllowedContentType =
    (typeof signedConcessionaireSelectionDecisionAllowedContentTypes)[number];

export const signedConcessionaireSelectionDecisionMaxSizeBytes =
    20 * 1024 * 1024;

export function isSignedConcessionaireSelectionDecisionAllowedContentType(
    contentType: string,
): contentType is SignedConcessionaireSelectionDecisionAllowedContentType {
    return signedConcessionaireSelectionDecisionAllowedContentTypes.includes(
        contentType as SignedConcessionaireSelectionDecisionAllowedContentType,
    );
}
