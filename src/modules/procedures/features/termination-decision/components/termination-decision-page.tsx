import { notFound } from "next/navigation";

import { str } from "@/building-blocks/application/localization";
import { NkrMessage } from "@/components/common/nkr-message";
import { ProcedurePageShell, ProcedureStatus } from "../../procedure";
import { getTerminationDecisionView } from "../application/get-termination-decision-view/get-termination-decision-view";
import { TerminationDecisionDeleteAction } from "./termination-decision-delete-action";
import { TerminationDecisionSteps } from "./termination-decision-steps";

export async function TerminationDecisionPage({
    organizationId,
    procedureId,
}: {
    readonly organizationId: string;
    readonly procedureId: string;
}) {
    const result = await getTerminationDecisionView(procedureId);

    if (
        !result.isSuccess ||
        result.value.procedure.concedentOrganizationId !== organizationId
    ) {
        notFound();
    }

    const { decision, procedure } = result.value;
    const isProcedureCompleted = procedure.status === ProcedureStatus.Completed;

    return (
        <ProcedurePageShell
            action={
                decision.isDeletable && (
                    <TerminationDecisionDeleteAction
                        organizationId={organizationId}
                        terminationDecisionId={decision.id}
                    />
                )
            }
            title={str.procedures.detail.steps.terminationDecisionTitle}
        >
            {isProcedureCompleted && (
                <NkrMessage
                    description={
                        str.procedures.terminationDecision
                            .procedureCompletedNotice
                    }
                    variant="warning"
                />
            )}
            <TerminationDecisionSteps view={result.value} />
        </ProcedurePageShell>
    );
}
