import { notFound } from "next/navigation";

import { str } from "@/building-blocks/application/localization";
import { ProcedurePageShell } from "../../procedure";
import { getTerminationDecisionView } from "../application/get-termination-decision-view/get-termination-decision-view";
import { TerminationDecisionSteps } from "./termination-decision-steps";

export async function RepeatOpeningTerminationDecisionPage({
    organizationId,
    sourceProcedureId,
}: {
    readonly organizationId: string;
    readonly sourceProcedureId: string;
}) {
    const result = await getTerminationDecisionView(sourceProcedureId);

    if (
        !result.isSuccess ||
        result.value.procedure.concedentOrganizationId !== organizationId
    ) {
        notFound();
    }

    return (
        <ProcedurePageShell
            title={str.procedures.detail.steps.repeatOpeningDecisionTitle}
        >
            <TerminationDecisionSteps readOnly view={result.value} />
        </ProcedurePageShell>
    );
}
