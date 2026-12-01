export const ProcedurePublicationDocumentVariant = {
    Notice: "notice",
    Consolidated: "consolidated",
} as const;

export type ProcedurePublicationDocumentVariant =
    (typeof ProcedurePublicationDocumentVariant)[keyof typeof ProcedurePublicationDocumentVariant];
