export const signedTerminationDecisionAllowedContentTypes = [
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
] as const;

export type SignedTerminationDecisionAllowedContentType =
    (typeof signedTerminationDecisionAllowedContentTypes)[number];

export const signedTerminationDecisionMaxSizeBytes = 20 * 1024 * 1024;

export function isSignedTerminationDecisionAllowedContentType(
    contentType: string,
): contentType is SignedTerminationDecisionAllowedContentType {
    return signedTerminationDecisionAllowedContentTypes.includes(
        contentType as SignedTerminationDecisionAllowedContentType,
    );
}
