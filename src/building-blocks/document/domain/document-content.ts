export const DocumentImageMaxSizeBytes = 5 * 1024 * 1024;

export const allowedDocumentImageContentTypes = [
    "image/jpeg",
    "image/png",
] as const;

export type AllowedDocumentImageContentType =
    (typeof allowedDocumentImageContentTypes)[number];

export function isAllowedDocumentImageContentType(
    contentType: string,
): contentType is AllowedDocumentImageContentType {
    return allowedDocumentImageContentTypes.includes(
        contentType as AllowedDocumentImageContentType,
    );
}

export const DocumentFileMaxSizeBytes = 20 * 1024 * 1024;

export const allowedDocumentFileContentTypes = [
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
] as const;

export type AllowedDocumentFileContentType =
    (typeof allowedDocumentFileContentTypes)[number];

export function isAllowedDocumentFileContentType(
    contentType: string,
): contentType is AllowedDocumentFileContentType {
    return allowedDocumentFileContentTypes.includes(
        contentType as AllowedDocumentFileContentType,
    );
}

export const allowedDocumentArchiveContentTypes = [
    "application/zip",
    "application/x-zip-compressed",
    "application/vnd.rar",
    "application/x-rar-compressed",
] as const;

export type AllowedDocumentArchiveContentType =
    (typeof allowedDocumentArchiveContentTypes)[number];

export function isAllowedDocumentArchiveContentType(
    contentType: string,
): contentType is AllowedDocumentArchiveContentType {
    return allowedDocumentArchiveContentTypes.includes(
        contentType as AllowedDocumentArchiveContentType,
    );
}

export const allowedDocumentFileOrArchiveContentTypes = [
    ...allowedDocumentFileContentTypes,
    ...allowedDocumentArchiveContentTypes,
] as const;

export type AllowedDocumentFileOrArchiveContentType =
    (typeof allowedDocumentFileOrArchiveContentTypes)[number];
