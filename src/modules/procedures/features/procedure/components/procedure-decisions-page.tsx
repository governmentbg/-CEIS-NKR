import Link from "next/link";
import { notFound } from "next/navigation";
import { formatDate } from "@/building-blocks/application/format";
import {
    getTranslator,
    str,
    type Translator,
} from "@/building-blocks/application/localization";
import { DecisionRow } from "@/components/common/decision-row";
import { NkrMessage } from "@/components/common/nkr-message";
import { getProcedureDecisionsNav } from "../application/get-procedure-decisions-nav/get-procedure-decisions-nav";
import { ProcedurePageShell } from "./procedure-page-shell/procedure-page-shell";

export async function ProcedureDecisionsPage({
    concessionaireSelectionRows,
    terminationDecisionRow,
    organizationId,
    procedureId,
    action,
}: {
    // Contributed by the route rather than imported here: the procedure feature
    // must not depend on the features that own them.
    readonly concessionaireSelectionRows?: React.ReactNode;
    readonly terminationDecisionRow?: React.ReactNode;
    readonly organizationId: string;
    readonly procedureId: string;
    readonly action?: React.ReactNode;
}) {
    const [decisions, t] = await Promise.all([
        getProcedureDecisionsNav(procedureId),
        getTranslator(),
    ]);

    if (!decisions) {
        notFound();
    }

    const basePath = `/concedent/${organizationId}/procedures/${procedureId}`;

    return (
        <ProcedurePageShell
            action={action}
            title={str.procedures.detail.steps.decisionsTitle}
        >
            <div className="grid gap-4">
                {decisions.isMigrated && !decisions.hasOpeningDecision && (
                    <NkrMessage
                        description={
                            str.procedures.decision.list
                                .migratedDecisionsInDocuments
                        }
                        variant="info"
                    >
                        <p>
                            <Link href={`${basePath}/documents`}>
                                {t(str.procedures.management.goToDocuments)}
                            </Link>
                        </p>
                    </NkrMessage>
                )}
                <ul className="grid gap-2">
                    {decisions.hasOpeningDecision && (
                        <DecisionRow
                            href={`${basePath}/opening-decision`}
                            label={t(
                                decisions.isRepeat
                                    ? str.procedures.decision.list
                                          .repeatOpeningDecision
                                    : str.procedures.decision.list
                                          .openingDecision,
                            )}
                        />
                    )}
                    {decisions.amendmentDecisions.map((decision, index) => (
                        <DecisionRow
                            badge={
                                decision.isBeingPrepared
                                    ? t(
                                          str.procedures.decision.list
                                              .beingPrepared,
                                      )
                                    : undefined
                            }
                            detail={decisionDetail(decision, t)}
                            href={`${basePath}/amendment-decision/${decision.amendmentDecisionId}`}
                            key={decision.amendmentDecisionId}
                            label={t(
                                str.procedures.decision.list
                                    .amendmentDecisionNumbered,
                                { number: index + 1 },
                            )}
                        />
                    ))}
                    {concessionaireSelectionRows}
                    {terminationDecisionRow}
                </ul>
            </div>
        </ProcedurePageShell>
    );
}

function decisionDetail(
    decision: {
        readonly decisionNumber: string | null;
        readonly decisionDate: Date | null;
    },
    t: Translator,
): string | undefined {
    const parts = [
        decision.decisionNumber
            ? t(str.procedures.decision.list.decisionNumber, {
                  number: decision.decisionNumber,
              })
            : null,
        decision.decisionDate ? formatDate(decision.decisionDate) : null,
    ].filter(Boolean);

    return parts.length > 0
        ? parts.join(t(str.procedures.decision.list.detailSeparator))
        : undefined;
}
