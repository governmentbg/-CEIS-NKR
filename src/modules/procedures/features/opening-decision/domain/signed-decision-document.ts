export const signedDecisionAllowedContentTypes = [
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
] as const;

export type SignedDecisionAllowedContentType =
    (typeof signedDecisionAllowedContentTypes)[number];

export const signedDecisionMaxSizeBytes = 20 * 1024 * 1024;

export function isSignedDecisionAllowedContentType(
    contentType: string,
): contentType is SignedDecisionAllowedContentType {
    return signedDecisionAllowedContentTypes.includes(
        contentType as SignedDecisionAllowedContentType,
    );
}
