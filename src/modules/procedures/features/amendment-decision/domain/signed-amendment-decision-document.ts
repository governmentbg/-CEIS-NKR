export const signedAmendmentDecisionAllowedContentTypes = [
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
] as const;

export type SignedAmendmentDecisionAllowedContentType =
    (typeof signedAmendmentDecisionAllowedContentTypes)[number];

export const signedAmendmentDecisionMaxSizeBytes = 20 * 1024 * 1024;

export function isSignedAmendmentDecisionAllowedContentType(
    contentType: string,
): contentType is SignedAmendmentDecisionAllowedContentType {
    return signedAmendmentDecisionAllowedContentTypes.includes(
        contentType as SignedAmendmentDecisionAllowedContentType,
    );
}
