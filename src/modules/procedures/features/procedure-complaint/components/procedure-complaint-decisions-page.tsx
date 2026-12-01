import { notFound } from "next/navigation";

import { getTranslator, str } from "@/building-blocks/application/localization";
import { NkrMessage } from "@/components/common/nkr-message";
import { procedureAuthorizationService } from "../../../procedure-authorization-service";
import { getProcedureComplaintView } from "../application/get-procedure-complaint-view/get-procedure-complaint-view";
import { ProcedureComplaintStatus } from "../domain/procedure-complaint-status";
import { AddProcedureComplaintDecisionForm } from "./add-procedure-complaint-decision-form";
import { ProcedureComplaintDecisionCard } from "./procedure-complaint-decision-card";

export async function ProcedureComplaintDecisionsPage({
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

    const [t, complaint] = await Promise.all([
        getTranslator(),
        getProcedureComplaintView({ procedureId, procedureComplaintId }),
    ]);
    if (!complaint) {
        notFound();
    }

    if (complaint.status !== ProcedureComplaintStatus.Published) {
        return (
            <NkrMessage
                description={str.procedures.complaints.decisions.lockedHint}
                variant="info"
            />
        );
    }

    return (
        <div className="flex flex-col gap-6">
            {complaint.decisions.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                    {t(str.procedures.complaints.decisions.empty)}
                </p>
            ) : (
                <div className="grid gap-4">
                    {complaint.decisions.map((decision) => (
                        <ProcedureComplaintDecisionCard
                            decision={decision}
                            key={decision.id}
                            procedureComplaintId={complaint.id}
                        />
                    ))}
                </div>
            )}
            <AddProcedureComplaintDecisionForm
                procedureComplaintId={complaint.id}
            />
        </div>
    );
}
