import "server-only";

import {
    type ProcedureComplaintDecisionView,
    type ProcedureComplaintDetailView,
    type ProcedureComplaintDocumentView,
    procedureComplaintReadOnlyRepository,
} from "../../infrastructure/procedure-complaint-read-only-repository";

export type {
    ProcedureComplaintDecisionView,
    ProcedureComplaintDetailView,
    ProcedureComplaintDocumentView,
};

// Scoped by both ids: a complaint that belongs to another procedure resolves to
// null here, so the route renders a not-found instead of another procedure's
// complaint file.
export async function getProcedureComplaintView(input: {
    readonly procedureId: string;
    readonly procedureComplaintId: string;
}): Promise<ProcedureComplaintDetailView | null> {
    return await procedureComplaintReadOnlyRepository.findDetailView(input);
}
