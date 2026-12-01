import { getTranslator, str } from "@/building-blocks/application/localization";
import { DecisionRow } from "@/components/common/decision-row";
import type { ProcedureConcessionaireSelectionView } from "../application/get-procedure-concessionaire-selection-view/get-procedure-concessionaire-selection-view";
import { ConcessionaireSelectionDecisionKind } from "../domain/concessionaire-selection-decision-kind";
import { ConcessionaireSelectionDecisionDeletableRowMenu } from "./concessionaire-selection-decision-delete-action";

const list = str.procedures.decision.list;

const labelKeywordByKind = {
    [ConcessionaireSelectionDecisionKind.FirstRanked]:
        list.concessionaireSelectionDecision,
    [ConcessionaireSelectionDecisionKind.SecondRanked]:
        list.secondRankConcessionaireSelectionDecision,
} as const;

// The selection decisions of a procedure as rows of the decisions list. The
// procedure feature owns that page but must not depend on this feature, so the
// rows are contributed to it as a slot.
export async function ProcedureConcessionaireSelectionDecisionRows({
    organizationId,
    view,
}: {
    readonly organizationId: string;
    readonly view: ProcedureConcessionaireSelectionView;
}) {
    const t = await getTranslator();
    const basePath = `/concedent/${organizationId}/procedures/${view.procedureId}`;

    return view.decisions.map((decision) => {
        const href = `${basePath}/concessionaire-selection-decision/${decision.id}`;

        return (
            <DecisionRow
                href={href}
                key={decision.id}
                label={t(labelKeywordByKind[decision.kind])}
                menu={
                    decision.isDeletable ? (
                        <ConcessionaireSelectionDecisionDeletableRowMenu
                            concessionaireSelectionDecisionId={decision.id}
                            href={href}
                            organizationId={organizationId}
                        />
                    ) : undefined
                }
            />
        );
    });
}
