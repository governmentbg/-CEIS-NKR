export const signedConcessionTerminationInfoAllowedContentTypes = [
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
] as const;

export type SignedConcessionTerminationInfoAllowedContentType =
    (typeof signedConcessionTerminationInfoAllowedContentTypes)[number];

export const signedConcessionTerminationInfoMaxSizeBytes = 20 * 1024 * 1024;

export function isSignedConcessionTerminationInfoAllowedContentType(
    contentType: string,
): contentType is SignedConcessionTerminationInfoAllowedContentType {
    return signedConcessionTerminationInfoAllowedContentTypes.includes(
        contentType as SignedConcessionTerminationInfoAllowedContentType,
    );
}
