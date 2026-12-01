import "server-only";

import {
    type ProcedureComplaintListItem,
    procedureComplaintReadOnlyRepository,
} from "../../infrastructure/procedure-complaint-read-only-repository";

export type { ProcedureComplaintListItem };

export async function getProcedureComplaints(
    procedureId: string,
): Promise<ProcedureComplaintListItem[]> {
    return await procedureComplaintReadOnlyRepository.findByProcedureId(
        procedureId,
    );
}
