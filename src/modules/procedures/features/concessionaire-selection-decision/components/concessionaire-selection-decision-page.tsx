import Link from "next/link";
import { notFound } from "next/navigation";

import { getTranslator, str } from "@/building-blocks/application/localization";
import { NkrMessage } from "@/components/common/nkr-message";
import { ProcedurePageShell, ProcedureStatus } from "../../procedure";
import { getConcessionaireSelectionDecisionView } from "../application/get-concessionaire-selection-decision-view/get-concessionaire-selection-decision-view";
import { ConcessionaireSelectionDecisionKind } from "../domain/concessionaire-selection-decision-kind";
import { ConcessionaireSelectionDecisionDeleteAction } from "./concessionaire-selection-decision-delete-action";
import { ConcessionaireSelectionDecisionSteps } from "./concessionaire-selection-decision-steps";

const titleKeywordByKind = {
    [ConcessionaireSelectionDecisionKind.FirstRanked]:
        str.procedures.detail.steps.concessionaireSelectionDecisionTitle,
    [ConcessionaireSelectionDecisionKind.SecondRanked]:
        str.procedures.detail.steps
            .secondRankConcessionaireSelectionDecisionTitle,
} as const;

export async function ConcessionaireSelectionDecisionPage({
    concessionaireSelectionDecisionId,
    organizationId,
    procedureId,
}: {
    readonly concessionaireSelectionDecisionId: string;
    readonly organizationId: string;
    readonly procedureId: string;
}) {
    const [result, t] = await Promise.all([
        getConcessionaireSelectionDecisionView(
            concessionaireSelectionDecisionId,
        ),
        getTranslator(),
    ]);

    if (
        !result.isSuccess ||
        result.value.procedure.id !== procedureId ||
        result.value.procedure.concedentOrganizationId !== organizationId
    ) {
        notFound();
    }

    const { decision, procedure, secondRankDecisionId } = result.value;
    const isProcedureTerminated =
        procedure.status === ProcedureStatus.Terminated;

    return (
        <ProcedurePageShell
            action={
                decision.isDeletable && (
                    <ConcessionaireSelectionDecisionDeleteAction
                        concessionaireSelectionDecisionId={decision.id}
                        organizationId={organizationId}
                    />
                )
            }
            title={titleKeywordByKind[decision.kind]}
        >
            {isProcedureTerminated && (
                <NkrMessage
                    description={
                        str.procedures.concessionaireSelectionDecision
                            .procedureTerminatedNotice
                    }
                    variant="warning"
                />
            )}
            {secondRankDecisionId && (
                <NkrMessage
                    description={
                        str.procedures.concessionaireSelectionDecision
                            .secondRankNotice
                    }
                    variant="info"
                >
                    <p>
                        <Link
                            href={`/concedent/${organizationId}/procedures/${procedureId}/concessionaire-selection-decision/${secondRankDecisionId}`}
                        >
                            {t(str.procedures.decision.list.open)}
                        </Link>
                    </p>
                </NkrMessage>
            )}
            <ConcessionaireSelectionDecisionSteps view={result.value} />
        </ProcedurePageShell>
    );
}
