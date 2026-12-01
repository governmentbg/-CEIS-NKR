import { getTranslator, str } from "@/building-blocks/application/localization";
import { DecisionRow } from "@/components/common/decision-row";
import type { ProcedureTerminationView } from "../application/get-procedure-termination-view/get-procedure-termination-view";
import { TerminationDecisionDeletableRowMenu } from "./termination-decision-delete-action";

// The termination decision of a procedure as a row of the decisions list. The
// procedure feature owns that page but must not depend on this feature, so the
// row is contributed to it as a slot.
export async function ProcedureTerminationDecisionRow({
    organizationId,
    view,
}: {
    readonly organizationId: string;
    readonly view: ProcedureTerminationView;
}) {
    if (view.terminationDecisionId === null) {
        return null;
    }

    const t = await getTranslator();
    const href = `/concedent/${organizationId}/procedures/${view.procedureId}/termination-decision`;

    return (
        <DecisionRow
            href={href}
            label={t(str.procedures.decision.list.terminationDecision)}
            menu={
                view.isTerminationDecisionDeletable ? (
                    <TerminationDecisionDeletableRowMenu
                        href={href}
                        organizationId={organizationId}
                        terminationDecisionId={view.terminationDecisionId}
                    />
                ) : undefined
            }
        />
    );
}
