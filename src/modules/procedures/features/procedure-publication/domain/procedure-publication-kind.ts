export const ProcedurePublicationKind = {
    ConcessionNotice: "CONCESSION_NOTICE",
    Corrigendum: "CORRIGENDUM",
} as const;

export type ProcedurePublicationKind =
    (typeof ProcedurePublicationKind)[keyof typeof ProcedurePublicationKind];
