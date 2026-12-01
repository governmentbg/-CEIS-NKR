import { notFound } from "next/navigation";

import { getTranslator, str } from "@/building-blocks/application/localization";
import { procedureAuthorizationService } from "../../../procedure-authorization-service";
import {
    getProcedure,
    isLiveProcedureStatus,
    isPublishedProcedureStatus,
    ProcedurePageShell,
} from "../../procedure";
import { getProcedureComplaints } from "../application/get-procedure-complaints/get-procedure-complaints";
import { CreateProcedureComplaintDialog } from "./create-procedure-complaint-dialog";
import { ProcedureComplaintsTable } from "./procedure-complaints-table";

export async function ProcedureComplaintsPage({
    organizationId,
    procedureId,
}: {
    readonly organizationId: string;
    readonly procedureId: string;
}) {
    const procedure = await getProcedure(procedureId);

    // A complaint file exists only for a published, non-amendment procedure; an
    // amendment is a draft copy and never carries appeals of its own.
    if (
        procedure?.concedentOrganizationId !== organizationId ||
        procedure.isAmendment ||
        !isPublishedProcedureStatus(procedure.status)
    ) {
        notFound();
    }

    await procedureAuthorizationService.canManageProcedure(procedure);

    const [t, complaints] = await Promise.all([
        getTranslator(),
        getProcedureComplaints(procedureId),
    ]);

    const basePath = `/concedent/${organizationId}/procedures/${procedureId}`;
    // Several complaints may be live at once, so only the procedure's own
    // status gates a new one.
    const canCreate = isLiveProcedureStatus(procedure.status);

    return (
        <ProcedurePageShell
            action={
                <CreateProcedureComplaintDialog
                    basePath={basePath}
                    canCreate={canCreate}
                    procedureId={procedureId}
                />
            }
            title={str.procedures.detail.steps.complaintsTitle}
        >
            <div className="flex flex-col gap-6">
                <p className="text-muted-foreground text-sm">
                    {t(str.procedures.complaints.intro)}
                </p>

                <ProcedureComplaintsTable
                    basePath={basePath}
                    complaints={complaints}
                    procedureId={procedureId}
                />
            </div>
        </ProcedurePageShell>
    );
}
