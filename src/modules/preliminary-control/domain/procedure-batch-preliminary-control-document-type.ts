export const ProcedureBatchPreliminaryControlDocumentType = {
    Opinion: "OPINION",
    RecommendationsReport: "RECOMMENDATIONS_REPORT",
} as const;

export type ProcedureBatchPreliminaryControlDocumentType =
    (typeof ProcedureBatchPreliminaryControlDocumentType)[keyof typeof ProcedureBatchPreliminaryControlDocumentType];

export const procedureBatchPreliminaryControlDocumentTypes = Object.values(
    ProcedureBatchPreliminaryControlDocumentType,
);
