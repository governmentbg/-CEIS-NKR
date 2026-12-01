import Link from "next/link";
import { notFound } from "next/navigation";

import { formatDate } from "@/building-blocks/application/format";
import {
    getTranslator,
    str,
    type Translator,
} from "@/building-blocks/application/localization";
import { statusKeywords } from "@/components/common/concession-status-badge-config";
import { ManagementCard } from "@/components/common/management-card";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConcessionPageShell } from "../../concession";
import {
    ConcessionDeferredStateGazetteIssues,
    getConcessionDeferredStateGazetteIssues,
} from "../../concession-publication";
import {
    type ConcessionManagementCard,
    type ConcessionManagementTerminateState,
    isExecutableConcessionManagementCard,
} from "../application/get-concession-management-view/concession-management-rules";
import { getConcessionManagementView } from "../application/get-concession-management-view/get-concession-management-view";
import { CreateConcessionAmendmentButton } from "./create-concession-amendment-button";
import { TerminateConcessionButton } from "./terminate-concession-button";

const management = str.concessions.management;

export async function ConcessionManagementPage({
    concessionId,
    organizationId,
}: {
    readonly concessionId: string;
    readonly organizationId: string;
}) {
    const [view, t, deferredStateGazetteIssues] = await Promise.all([
        getConcessionManagementView(concessionId),
        getTranslator(),
        getConcessionDeferredStateGazetteIssues(concessionId),
    ]);

    if (view?.concedentOrganizationId !== organizationId) {
        notFound();
    }

    const concessionsPath = `/concedent/${organizationId}/concessions`;
    const basePath = `${concessionsPath}/${concessionId}`;
    const stage = t(statusKeywords[view.stage]);

    return (
        <ConcessionPageShell
            title={str.concessions.detail.steps.managementTitle}
        >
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
                    {view.terminatedOn && (
                        <p>
                            {t(management.intro.terminatedOn, {
                                date: formatDate(view.terminatedOn),
                            })}
                        </p>
                    )}
                </div>

                <ConcessionDeferredStateGazetteIssues
                    issues={deferredStateGazetteIssues}
                    t={t}
                />

                {view.cards.length > 0 && (
                    <div className="grid gap-4">
                        {view.cards.map((card) => (
                            <ConcessionActionCard
                                basePath={basePath}
                                card={card}
                                concessionId={concessionId}
                                concessionsPath={concessionsPath}
                                isAwaitingEnrichment={view.isAwaitingEnrichment}
                                key={card.kind}
                                organizationId={organizationId}
                                t={t}
                            />
                        ))}
                    </div>
                )}
            </div>
        </ConcessionPageShell>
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

// The control the header bar shows for an existing amendment: a link into it,
// or, while it is pending publication and apply-back may delete it at any
// moment, the disabled label instead of a link that could land on a 404.
function ExistingAmendmentControl({
    amendmentId,
    concessionsPath,
    t,
}: {
    readonly amendmentId: string | null;
    readonly concessionsPath: string;
    readonly t: Translator;
}) {
    if (amendmentId === null) {
        return (
            <Button color="blue" disabled emphasis="secondary" size="sm">
                {t(str.concessions.amendment.applying)}
            </Button>
        );
    }

    return (
        <GuidanceLink
            href={`${concessionsPath}/${amendmentId}`}
            label={t(str.concessions.amendment.goTo)}
        />
    );
}

function TerminateCardControl({
    basePath,
    concessionId,
    concessionsPath,
    state,
    t,
}: {
    readonly basePath: string;
    readonly concessionId: string;
    readonly concessionsPath: string;
    readonly state: ConcessionManagementTerminateState;
    readonly t: Translator;
}) {
    if (state.kind === "ready") {
        return <TerminateConcessionButton concessionId={concessionId} />;
    }

    if (state.kind === "missingDocument") {
        return (
            <GuidanceLink
                href={`${basePath}/documents`}
                label={t(management.goToDocuments)}
            />
        );
    }

    return (
        <ExistingAmendmentControl
            amendmentId={state.isPendingPublication ? null : state.amendmentId}
            concessionsPath={concessionsPath}
            t={t}
        />
    );
}

function ConcessionActionCard({
    basePath,
    card,
    concessionId,
    concessionsPath,
    isAwaitingEnrichment,
    organizationId,
    t,
}: {
    readonly basePath: string;
    readonly card: ConcessionManagementCard;
    readonly concessionId: string;
    readonly concessionsPath: string;
    readonly isAwaitingEnrichment: boolean;
    readonly organizationId: string;
    readonly t: Translator;
}) {
    const emphasis =
        !isAwaitingEnrichment && isExecutableConcessionManagementCard(card)
            ? "executable"
            : "guidance";

    switch (card.kind) {
        case "terminate":
            return (
                <ManagementCard
                    description={t(management.terminate[card.state.kind])}
                    emphasis={emphasis}
                    title={t(management.terminate.title)}
                >
                    <TerminateCardControl
                        basePath={basePath}
                        concessionId={concessionId}
                        concessionsPath={concessionsPath}
                        state={card.state}
                        t={t}
                    />
                </ManagementCard>
            );
        case "amendment":
            return (
                <ManagementCard
                    description={t(
                        card.state.kind === "none"
                            ? management.amendment.none
                            : management.amendment.draft,
                    )}
                    emphasis={emphasis}
                    title={t(management.amendment.title)}
                >
                    {card.state.kind === "none" ? (
                        <CreateConcessionAmendmentButton
                            concessionId={concessionId}
                            organizationId={organizationId}
                        />
                    ) : (
                        <ExistingAmendmentControl
                            amendmentId={
                                card.state.kind === "draft"
                                    ? card.state.amendmentId
                                    : null
                            }
                            concessionsPath={concessionsPath}
                            t={t}
                        />
                    )}
                </ManagementCard>
            );
    }
}
