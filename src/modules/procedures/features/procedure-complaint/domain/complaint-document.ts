// The upload rules for every document the complaint owns: the complaint itself,
// its accompanying documents, and the reviewing bodies' decisions and rulings.
export const complaintAllowedContentTypes = [
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
] as const;

export type ComplaintAllowedContentType =
    (typeof complaintAllowedContentTypes)[number];

export const complaintMaxSizeBytes = 20 * 1024 * 1024;

export function isComplaintAllowedContentType(
    contentType: string,
): contentType is ComplaintAllowedContentType {
    return complaintAllowedContentTypes.includes(
        contentType as ComplaintAllowedContentType,
    );
}

// Which of the complaint's documents a download refers to. It lives in the domain
// rather than beside the download schema so the client form can name a field
// without importing an application module, which would pull server-only
// localization into the browser bundle.
export const complaintDocumentField = {
    complaint: "complaint",
    additional: "additional",
    decision: "decision",
} as const;

export type ComplaintDocumentField =
    (typeof complaintDocumentField)[keyof typeof complaintDocumentField];
