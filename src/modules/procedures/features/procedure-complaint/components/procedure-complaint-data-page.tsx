import { notFound } from "next/navigation";

import { procedureAuthorizationService } from "../../../procedure-authorization-service";
import { getProcedureComplaintView } from "../application/get-procedure-complaint-view/get-procedure-complaint-view";
import { ProcedureComplaintForm } from "./procedure-complaint-form";

export async function ProcedureComplaintDataPage({
    organizationId,
    procedureId,
    procedureComplaintId,
}: {
    readonly organizationId: string;
    readonly procedureId: string;
    readonly procedureComplaintId: string;
}) {
    const authorizationResult =
        await procedureAuthorizationService.canManageComplaint(
            procedureComplaintId,
        );
    if (!authorizationResult.isSuccess) {
        notFound();
    }

    const { procedure } = authorizationResult.value;
    if (
        procedure.id !== procedureId ||
        procedure.concedentOrganizationId !== organizationId
    ) {
        notFound();
    }

    const complaint = await getProcedureComplaintView({
        procedureId,
        procedureComplaintId,
    });
    if (!complaint) {
        notFound();
    }

    return (
        <ProcedureComplaintForm
            complaint={complaint}
            isRepeatProcedure={procedure.isRepeat}
        />
    );
}
