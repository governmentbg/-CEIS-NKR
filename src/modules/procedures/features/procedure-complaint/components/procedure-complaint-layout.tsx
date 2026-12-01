import { notFound } from "next/navigation";

import { str } from "@/building-blocks/application/localization";
import { procedureAuthorizationService } from "../../../procedure-authorization-service";
import { ProcedurePageShell } from "../../procedure";
import { getProcedureComplaintView } from "../application/get-procedure-complaint-view/get-procedure-complaint-view";
import { ProcedureComplaintHeader } from "./procedure-complaint-header";
import { ProcedureComplaintTabs } from "./procedure-complaint-tabs";

export async function ProcedureComplaintLayout({
    organizationId,
    procedureId,
    procedureComplaintId,
    children,
}: {
    readonly organizationId: string;
    readonly procedureId: string;
    readonly procedureComplaintId: string;
    readonly children: React.ReactNode;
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

    const basePath = `/concedent/${organizationId}/procedures/${procedureId}`;

    return (
        <ProcedurePageShell title={str.procedures.complaints.detailTitle}>
            <div className="flex flex-col gap-6">
                <ProcedureComplaintHeader
                    basePath={basePath}
                    status={complaint.status}
                />
                <ProcedureComplaintTabs
                    complaintPath={`${basePath}/complaints/${complaint.id}`}
                    status={complaint.status}
                />
                {children}
            </div>
        </ProcedurePageShell>
    );
}
