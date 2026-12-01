import Link from "next/link";
import { notFound } from "next/navigation";

import { formatDateTime } from "@/building-blocks/application/format";
import {
    getTranslator,
    str,
    type Translator,
} from "@/building-blocks/application/localization";
import { ManagementCard } from "@/components/common/management-card";
import { NkrMessage } from "@/components/common/nkr-message";
import { statusKeywords } from "@/components/common/procedure-status-badge-config";
import { Button, buttonVariants } from "@/components/ui/button";
import { concessionaireSelectionDecisionStatusKeyword } from "../../concessionaire-selection-decision";
import { ProcedurePageShell, ProcedureStatus } from "../../procedure";
import {
    getProcedureDeferredStateGazetteIssues,
    ProcedureDeferredStateGazetteIssues,
} from "../../procedure-publication";
import { terminationDecisionStatusKeyword } from "../../termination-decision";
import { getProcedureManagementView } from "../application/get-procedure-management-view/get-procedure-management-view";
import {
    isExecutableProcedureManagementCard,
    type ProcedureManagementCard as ProcedureManagementCardModel,
} from "../application/get-procedure-management-view/procedure-management-rules";
import { CompleteProcedureButton } from "./complete-procedure-button";
import { CreateProcedureAmendmentButton } from "./create-procedure-amendment-button";
import { ResumeProcedureButton } from "./resume-procedure-button";
import { SuspendProcedureButton } from "./suspend-procedure-button";
import { TerminateProcedureButton } from "./terminate-procedure-button";

const management = str.procedures.management;

export async function ProcedureManagementPage({
    organizationId,
    procedureId,
}: {
    readonly organizationId: string;
    readonly procedureId: string;
}) {
    const [view, t, deferredStateGazetteIssues] = await Promise.all([
        getProcedureManagementView(procedureId),
        getTranslator(),
        getProcedureDeferredStateGazetteIssues(procedureId),
    ]);

    if (view?.concedentOrganizationId !== organizationId) {
        notFound();
    }

    const proceduresPath = `/concedent/${organizationId}/procedures`;
    const basePath = `${proceduresPath}/${procedureId}`;
    const stage = t(statusKeywords[view.stage]);

    return (
        <ProcedurePageShell title={str.procedures.detail.steps.managementTitle}>
            <div className="flex flex-col gap-6">
                <div className="grid gap-1 text-sm text-muted-foreground">
                    <p>
                        {t(
                            view.isFinal
                                ? management.intro.final
                                : management.intro.stage,
                            { stage },
                        )}
                    </p>
                    {view.submissionDeadline && (
                        <p>
                            {t(
                                view.submissionDeadline.hasPassed
                                    ? management.intro.deadlinePassed
                                    : management.intro.deadlineAhead,
                                {
                                    date: formatDateTime(
                                        view.submissionDeadline.date,
                                    ),
                                },
                            )}
                        </p>
                    )}
                    {view.stage === ProcedureStatus.Suspended && (
                        <p>{t(management.intro.suspendedReturnsTo)}</p>
                    )}
                </div>

                <ProcedureDeferredStateGazetteIssues
                    issues={deferredStateGazetteIssues}
                    t={t}
                />

                {view.cards.length > 0 && (
                    <div className="grid gap-4">
                        {view.cards.map((card) => (
                            <ProcedureActionCard
                                basePath={basePath}
                                card={card}
                                isAwaitingEnrichment={view.isAwaitingEnrichment}
                                key={card.kind}
                                organizationId={organizationId}
                                procedureId={procedureId}
                                proceduresPath={proceduresPath}
                                t={t}
                            />
                        ))}
                    </div>
                )}

                {view.isFinal && (
                    <NkrMessage
                        description={management.finalDocuments}
                        variant="info"
                    >
                        <p>
                            <Link href={`${basePath}/documents`}>
                                {t(management.goToDocuments)}
                            </Link>
                        </p>
                    </NkrMessage>
                )}

                {view.showsLiveComplaintWarning && (
                    <NkrMessage
                        description={management.finalLiveComplaint}
                        variant="warning"
                    >
                        <p>
                            <Link href={`${basePath}/complaints`}>
                                {t(management.goToComplaints)}
                            </Link>
                        </p>
                    </NkrMessage>
                )}
            </div>
        </ProcedurePageShell>
    );
}

const guidanceLinkClassName = buttonVariants({
    color: "blue",
    emphasis: "tertiary",
    size: "sm",
});

function GuidanceLink({
    href,
    label,
}: {
    readonly href: string;
    readonly label: string;
}) {
    return (
        <Link className={guidanceLinkClassName} href={href}>
            {label}
        </Link>
    );
}

function CompleteCardAction({
    basePath,
    card,
    procedureId,
    t,
}: {
    readonly basePath: string;
    readonly card: Extract<ProcedureManagementCardModel, { kind: "complete" }>;
    readonly procedureId: string;
    readonly t: Translator;
}) {
    if (card.decision.kind === "signed") {
        return <CompleteProcedureButton procedureId={procedureId} />;
    }

    if (card.decision.kind === "unsigned" && card.decisionId !== null) {
        return (
            <GuidanceLink
                href={`${basePath}/concessionaire-selection-decision/${card.decisionId}`}
                label={t(management.openDecision)}
            />
        );
    }

    return (
        <GuidanceLink
            href={`${basePath}/decisions`}
            label={t(management.goToDecisions)}
        />
    );
}

function TerminateCardAction({
    basePath,
    card,
    organizationId,
    procedureId,
    t,
}: {
    readonly basePath: string;
    readonly card: Extract<ProcedureManagementCardModel, { kind: "terminate" }>;
    readonly organizationId: string;
    readonly procedureId: string;
    readonly t: Translator;
}) {
    if (card.decision.kind === "signed") {
        return (
            <TerminateProcedureButton
                createsRepeatProcedure={card.createsRepeatProcedure}
                organizationId={organizationId}
                procedureId={procedureId}
            />
        );
    }

    if (card.decision.kind === "unsigned") {
        return (
            <GuidanceLink
                href={`${basePath}/termination-decision`}
                label={t(management.openDecision)}
            />
        );
    }

    return (
        <GuidanceLink
            href={`${basePath}/decisions`}
            label={t(management.goToDecisions)}
        />
    );
}

function AmendmentCardAction({
    card,
    organizationId,
    procedureId,
    proceduresPath,
    t,
}: {
    readonly card: Extract<ProcedureManagementCardModel, { kind: "amendment" }>;
    readonly organizationId: string;
    readonly procedureId: string;
    readonly proceduresPath: string;
    readonly t: Translator;
}) {
    if (card.amendment.kind === "none") {
        return (
            <CreateProcedureAmendmentButton
                organizationId={organizationId}
                procedureId={procedureId}
            />
        );
    }

    if (card.amendment.kind === "draft") {
        return (
            <GuidanceLink
                href={`${proceduresPath}/${card.amendment.amendmentId}`}
                label={t(management.amendment.open)}
            />
        );
    }

    return (
        <Button color="blue" disabled emphasis="secondary" size="sm">
            {t(str.procedures.amendment.applying)}
        </Button>
    );
}

function ProcedureActionCard({
    basePath,
    card,
    isAwaitingEnrichment,
    organizationId,
    procedureId,
    proceduresPath,
    t,
}: {
    readonly basePath: string;
    readonly card: ProcedureManagementCardModel;
    readonly isAwaitingEnrichment: boolean;
    readonly organizationId: string;
    readonly procedureId: string;
    readonly proceduresPath: string;
    readonly t: Translator;
}) {
    const emphasis =
        !isAwaitingEnrichment && isExecutableProcedureManagementCard(card)
            ? "executable"
            : "guidance";

    switch (card.kind) {
        case "complete":
            return (
                <ManagementCard
                    description={[
                        card.decision.kind === "unsigned"
                            ? t(management.complete.unsigned, {
                                  status: t(
                                      concessionaireSelectionDecisionStatusKeyword(
                                          card.decision.decisionStatus,
                                      ),
                                  ),
                              })
                            : t(management.complete[card.decision.kind]),
                        ...(card.showsSecondPlaceHint
                            ? [t(management.complete.secondPlaceHint)]
                            : []),
                    ].join(" ")}
                    emphasis={emphasis}
                    title={t(management.complete.title)}
                >
                    <CompleteCardAction
                        basePath={basePath}
                        card={card}
                        procedureId={procedureId}
                        t={t}
                    />
                </ManagementCard>
            );
        case "secondPlaceSelection":
            return (
                <ManagementCard
                    description={t(management.secondPlaceSelection.description)}
                    emphasis={emphasis}
                    title={t(management.secondPlaceSelection.title)}
                >
                    <GuidanceLink
                        href={`${basePath}/decisions`}
                        label={t(management.goToDecisions)}
                    />
                </ManagementCard>
            );
        case "terminate":
            return (
                <ManagementCard
                    description={
                        card.decision.kind === "unsigned"
                            ? t(management.terminate.unsigned, {
                                  status: t(
                                      terminationDecisionStatusKeyword(
                                          card.decision.decisionStatus,
                                      ),
                                  ),
                              })
                            : [
                                  t(management.terminate[card.decision.kind]),
                                  ...(card.decision.kind === "signed" &&
                                  card.createsRepeatProcedure
                                      ? [
                                            t(
                                                str.procedures
                                                    .terminationDecision
                                                    .terminateRepeatHint,
                                            ),
                                        ]
                                      : []),
                              ].join(" ")
                    }
                    emphasis={emphasis}
                    title={t(management.terminate.title)}
                >
                    <TerminateCardAction
                        basePath={basePath}
                        card={card}
                        organizationId={organizationId}
                        procedureId={procedureId}
                        t={t}
                    />
                </ManagementCard>
            );
        case "amendment":
            return (
                <ManagementCard
                    description={t(
                        card.amendment.kind === "none"
                            ? management.amendment.none
                            : management.amendment.draft,
                    )}
                    emphasis={emphasis}
                    title={t(management.amendment.title)}
                >
                    <AmendmentCardAction
                        card={card}
                        organizationId={organizationId}
                        procedureId={procedureId}
                        proceduresPath={proceduresPath}
                        t={t}
                    />
                </ManagementCard>
            );
        case "suspend":
            return (
                <ManagementCard
                    description={t(management.suspend.description)}
                    emphasis={emphasis}
                    title={t(management.suspend.title)}
                >
                    <SuspendProcedureButton procedureId={procedureId} />
                </ManagementCard>
            );
        case "resume":
            return (
                <ManagementCard
                    description={t(management.resume.description)}
                    emphasis={emphasis}
                    title={t(management.resume.title)}
                >
                    <ResumeProcedureButton
                        amendmentKind={card.amendment.kind}
                        procedureId={procedureId}
                    />
                </ManagementCard>
            );
    }
}
