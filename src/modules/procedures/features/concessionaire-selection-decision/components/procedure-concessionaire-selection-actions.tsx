"use client";

import { IconPlus } from "@tabler/icons-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

import { formValidationService } from "@/building-blocks/application/forms";
import {
    type Keyword,
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import {
    AwaitingEnrichmentLockTooltip,
    useAwaitingEnrichmentLock,
} from "@/components/common/awaiting-enrichment-lock";
import { Button } from "@/components/ui/button";
import { createConcessionaireSelectionDecisionAction } from "../application/create-concessionaire-selection-decision/create-concessionaire-selection-decision.action";
import type { ProcedureConcessionaireSelectionView } from "../application/get-procedure-concessionaire-selection-view/get-procedure-concessionaire-selection-view";
import { ConcessionaireSelectionDecisionKind } from "../domain/concessionaire-selection-decision-kind";

const selection = str.procedures.concessionaireSelectionDecision;

const labelsByKind: Record<
    ConcessionaireSelectionDecisionKind,
    {
        readonly start: Keyword;
        readonly starting: Keyword;
        readonly started: Keyword;
    }
> = {
    [ConcessionaireSelectionDecisionKind.FirstRanked]: {
        start: selection.start,
        starting: selection.starting,
        started: selection.started,
    },
    [ConcessionaireSelectionDecisionKind.SecondRanked]: {
        start: selection.startSecondRank,
        starting: selection.startingSecondRank,
        started: selection.startedSecondRank,
    },
};

export function ProcedureConcessionaireSelectionActions({
    organizationId,
    view,
}: {
    readonly organizationId: string;
    readonly view: ProcedureConcessionaireSelectionView;
}) {
    return (
        <>
            {view.canStartSelection && (
                <CreateDecisionButton
                    kind={ConcessionaireSelectionDecisionKind.FirstRanked}
                    organizationId={organizationId}
                    procedureId={view.procedureId}
                />
            )}
            {view.canStartSecondRankSelection && (
                <CreateDecisionButton
                    kind={ConcessionaireSelectionDecisionKind.SecondRanked}
                    organizationId={organizationId}
                    procedureId={view.procedureId}
                />
            )}
        </>
    );
}

function CreateDecisionButton({
    kind,
    organizationId,
    procedureId,
}: {
    readonly kind: ConcessionaireSelectionDecisionKind;
    readonly organizationId: string;
    readonly procedureId: string;
}) {
    const t = useTranslator();
    const isLocked = useAwaitingEnrichmentLock();
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const labels = labelsByKind[kind];

    function create() {
        startTransition(async () => {
            const result = await createConcessionaireSelectionDecisionAction({
                procedureId,
                kind,
            });

            if (!result.isSuccess) {
                formValidationService.showToastError(result.error, t, true);
                return;
            }

            toast.success(t(labels.started));
            router.push(
                `/concedent/${organizationId}/procedures/${procedureId}/concessionaire-selection-decision/${result.value.concessionaireSelectionDecisionId}`,
            );
        });
    }

    return (
        <AwaitingEnrichmentLockTooltip isLocked={isLocked}>
            <Button
                color="blue"
                disabled={isPending || isLocked}
                emphasis="tertiary"
                onClick={create}
                size="sm"
                type="button"
            >
                <IconPlus />
                {t(isPending ? labels.starting : labels.start)}
            </Button>
        </AwaitingEnrichmentLockTooltip>
    );
}
