import "server-only";

import {
    isLiveProcedureComplaintStatus,
    ProcedureComplaintStatus,
} from "../../domain/procedure-complaint-status";
import { procedureComplaintReadOnlyRepository } from "../../infrastructure/procedure-complaint-read-only-repository";

export interface ProcedureComplaintsSummary {
    /** A complaint whose data entry is unfinished (DRAFT or FILLED). */
    readonly hasLiveComplaint: boolean;
    readonly hasPublishedComplaint: boolean;
}

export async function getProcedureComplaintsSummary(
    procedureId: string,
): Promise<ProcedureComplaintsSummary> {
    const complaints =
        await procedureComplaintReadOnlyRepository.findByProcedureId(
            procedureId,
        );
    const statuses = complaints.map((complaint) => complaint.status);

    return {
        hasLiveComplaint: statuses.some(isLiveProcedureComplaintStatus),
        hasPublishedComplaint: statuses.includes(
            ProcedureComplaintStatus.Published,
        ),
    };
}
