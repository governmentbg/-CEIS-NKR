import { notFound } from "next/navigation";

import { str } from "@/building-blocks/application/localization";
import { Header, InstitutionalFooter, WorkspaceShell } from "@/components";
import { AwaitingEnrichmentLockProvider } from "@/components/common/awaiting-enrichment-lock";
import {
    ConcessionHeaderBar,
    ConcessionStepNav,
    canCreateExecutionInfo,
    getConcessionAmendmentView,
    getConcessionDetail,
    getConcessionPublicationNav,
    getConcessionStepCompletion,
    isTerminationInfoAvailable,
} from "@/modules/concessions";
import {
    ConcedentProfileRequiredPage,
    getConcedentProfileGate,
    requireConcedentOrganizationWorkspace,
} from "@/modules/core";

export const dynamic = "force-dynamic";

export default async function ConcessionWorkspaceLayout({
    children,
    formNav,
    params,
}: Readonly<{
    children: React.ReactNode;
    // The `@formNav` route slot: the open form's pages for the step navigation,
    // re-resolved on every navigation and empty on every other concession route.
    formNav: React.ReactNode;
    params: Promise<{ organizationId: string; concessionId: string }>;
}>) {
    const { organizationId, concessionId } = await params;

    const [
        ,
        profileGate,
        concession,
        publicationNavs,
        amendmentView,
        stepCompletion,
    ] = await Promise.all([
        requireConcedentOrganizationWorkspace(organizationId),
        getConcedentProfileGate(organizationId),
        getConcessionDetail(concessionId),
        getConcessionPublicationNav(concessionId),
        getConcessionAmendmentView(concessionId),
        getConcessionStepCompletion(concessionId),
    ]);

    if (
        concession?.concedentOrganizationId !== organizationId ||
        !stepCompletion
    ) {
        notFound();
    }

    if (!profileGate.isProfileValid) {
        return (
            <div className="flex flex-1 flex-col">
                <Header navLinks={[]} navLinksRightAligned={true} />
                <main className="flex w-full flex-1 flex-col">
                    <ConcedentProfileRequiredPage
                        canEditProfile={profileGate.canEditProfile}
                        organizationId={organizationId}
                    />
                </main>
                <InstitutionalFooter />
            </div>
        );
    }

    const basePath = `/concedent/${organizationId}/concessions/${concessionId}`;
    const isAmendment = amendmentView.kind === "amendment";

    const stepNav = (
        <ConcessionStepNav
            basePath={basePath}
            executionInfoSubmenu={formNav}
            isAmendment={isAmendment}
            law={concession.law}
            origin={concession.origin}
            publicationNavs={publicationNavs}
            showExecutionInfo={canCreateExecutionInfo({
                status: concession.status,
                isAmendment,
            })}
            showTerminationInfo={isTerminationInfoAvailable({
                law: concession.law,
                status: concession.status,
                isAmendment,
            })}
            status={concession.status}
            stepCompletion={stepCompletion}
        />
    );

    return (
        <div className="flex flex-1 flex-col">
            <Header
                navLinks={[]}
                navLinksRightAligned={true}
                stepNavSlot={stepNav}
            />
            <main className="flex w-full flex-1 flex-col">
                <AwaitingEnrichmentLockProvider
                    isLocked={concession.isAwaitingEnrichment}
                    messageKeyword={
                        concession.isEnrichedThroughWorkingCopy
                            ? str.common.migratedRecord.enrichment
                                  .workingCopyActionLocked
                            : str.common.migratedRecord.enrichment.actionLocked
                    }
                >
                    <WorkspaceShell
                        header={
                            <ConcessionHeaderBar
                                amendmentView={amendmentView}
                                concession={concession}
                                organizationId={organizationId}
                            />
                        }
                        sidebar={
                            <aside className="border-slate-200 border-r hidden lg:flex flex-col">
                                <div className="sticky top-22 self-start w-full">
                                    {stepNav}
                                </div>
                            </aside>
                        }
                    >
                        {children}
                    </WorkspaceShell>
                </AwaitingEnrichmentLockProvider>
            </main>
            <InstitutionalFooter />
        </div>
    );
}
