import { notFound } from "next/navigation";

import { str } from "@/building-blocks/application/localization";
import { getProcedure, ProcedurePageShell } from "../../procedure";
import { getAmendmentDecisionView } from "../application/get-amendment-decision-view/get-amendment-decision-view";
import { isAmendmentDecisionReachableFromProcedure } from "../domain/amendment-decision-reachability";
import { AmendmentDecisionSteps } from "./amendment-decision-steps";

export async function AmendmentDecisionPage({
    organizationId,
    procedureId,
    amendmentDecisionId,
}: {
    readonly organizationId: string;
    readonly procedureId: string;
    readonly amendmentDecisionId: string;
}) {
    const [result, viewedProcedure] = await Promise.all([
        getAmendmentDecisionView(amendmentDecisionId),
        getProcedure(procedureId),
    ]);

    if (!result.isSuccess || !viewedProcedure) {
        notFound();
    }

    const isReachable = isAmendmentDecisionReachableFromProcedure({
        decisionOwnerProcedureId: result.value.procedure.id,
        viewedProcedureId: procedureId,
        viewedProcedureAmendmentOfProcedureId:
            viewedProcedure.amendmentOfProcedureId,
    });

    if (
        !isReachable ||
        result.value.procedure.concedentOrganizationId !== organizationId
    ) {
        notFound();
    }

    return (
        <ProcedurePageShell
            title={str.procedures.detail.steps.amendmentDecisionTitle}
        >
            <AmendmentDecisionSteps view={result.value} />
        </ProcedurePageShell>
    );
}
