export const ProcedureDocumentType = {
    ConcessionDocumentation: "CONCESSION_DOCUMENTATION",
    DocumentationAnnexes: "DOCUMENTATION_ANNEXES",
    AmendedDocumentation: "AMENDED_DOCUMENTATION",
    AmendedDocumentationAnnexes: "AMENDED_DOCUMENTATION_ANNEXES",
    ConcessionJustification: "CONCESSION_JUSTIFICATION",
    ClarificationsAndInfo: "CLARIFICATIONS_AND_INFO",
    SubmittedComplaints: "SUBMITTED_COMPLAINTS",
    ComplaintDecisions: "COMPLAINT_DECISIONS",
    ProcedureReport: "PROCEDURE_REPORT",
    Other: "OTHER",
} as const;

export type ProcedureDocumentType =
    (typeof ProcedureDocumentType)[keyof typeof ProcedureDocumentType];

export interface ProcedureDocumentTypeConfig {
    readonly isRequired: boolean;
    readonly isMultiple: boolean;
}

export const procedureDocumentTypeConfig: Readonly<
    Record<ProcedureDocumentType, ProcedureDocumentTypeConfig>
> = {
    [ProcedureDocumentType.ConcessionDocumentation]: {
        isRequired: true,
        isMultiple: true,
    },
    [ProcedureDocumentType.DocumentationAnnexes]: {
        isRequired: false,
        isMultiple: true,
    },
    [ProcedureDocumentType.AmendedDocumentation]: {
        isRequired: false,
        isMultiple: true,
    },
    [ProcedureDocumentType.AmendedDocumentationAnnexes]: {
        isRequired: false,
        isMultiple: true,
    },
    [ProcedureDocumentType.ConcessionJustification]: {
        isRequired: true,
        isMultiple: false,
    },
    [ProcedureDocumentType.ClarificationsAndInfo]: {
        isRequired: false,
        isMultiple: true,
    },
    [ProcedureDocumentType.SubmittedComplaints]: {
        isRequired: false,
        isMultiple: true,
    },
    [ProcedureDocumentType.ComplaintDecisions]: {
        isRequired: false,
        isMultiple: true,
    },
    [ProcedureDocumentType.ProcedureReport]: {
        isRequired: false,
        isMultiple: true,
    },
    [ProcedureDocumentType.Other]: {
        isRequired: false,
        isMultiple: true,
    },
};

export function isValidProcedureDocumentType(
    value: string,
): value is ProcedureDocumentType {
    return Object.values(ProcedureDocumentType).includes(
        value as ProcedureDocumentType,
    );
}

export function getProcedureDocumentTypeConfig(
    type: ProcedureDocumentType,
): ProcedureDocumentTypeConfig {
    return procedureDocumentTypeConfig[type];
}

export function getRequiredProcedureDocumentTypes(): ProcedureDocumentType[] {
    return Object.values(ProcedureDocumentType).filter(
        (type) => procedureDocumentTypeConfig[type].isRequired,
    );
}
