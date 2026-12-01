import { notFound } from "next/navigation";

import { str } from "@/building-blocks/application/localization";
import { ProcedurePageShell } from "../../procedure";
import { getOpeningDecisionView } from "../application/get-opening-decision-view/get-opening-decision-view";
import { OpeningDecisionSteps } from "./opening-decision-steps";

export async function OpeningDecisionPage({
    organizationId,
    procedureId,
}: {
    readonly organizationId: string;
    readonly procedureId: string;
}) {
    const result = await getOpeningDecisionView(procedureId);

    if (
        !result.isSuccess ||
        result.value.procedure.concedentOrganizationId !== organizationId
    ) {
        notFound();
    }

    return (
        <ProcedurePageShell
            title={str.procedures.detail.steps.openingDecisionTitle}
        >
            <OpeningDecisionSteps view={result.value} />
        </ProcedurePageShell>
    );
}
