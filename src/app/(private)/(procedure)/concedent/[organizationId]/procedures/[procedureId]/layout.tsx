import { notFound } from "next/navigation";

import { Header, InstitutionalFooter, WorkspaceShell } from "@/components";
import { AwaitingEnrichmentLockProvider } from "@/components/common/awaiting-enrichment-lock";
import { getConcessionForProcedure } from "@/modules/concessions";
import {
    ConcedentProfileRequiredPage,
    getConcedentProfileGate,
    requireConcedentOrganizationWorkspace,
} from "@/modules/core";
import {
    getProcedureAmendmentView,
    getProcedureBasicData,
    getProcedureBatchView,
    getProcedureConcessionaireSelectionView,
    getProcedureDecisionsNav,
    getProcedurePublicationNav,
    getProcedureStepCompletion,
    getProcedureTerminationView,
    ProcedureHeaderBar,
    ProcedureStepNav,
} from "@/modules/procedures";

export const dynamic = "force-dynamic";

export default async function ProcedureWorkspaceLayout({
    children,
    params,
}: Readonly<{
    children: React.ReactNode;
    params: Promise<{ organizationId: string; procedureId: string }>;
}>) {
    const { organizationId, procedureId } = await params;

    const [
        ,
        profileGate,
        procedure,
        publicationNavs,
        amendmentView,
        decisionsNav,
        terminationView,
        concessionaireSelectionView,
        stepCompletion,
        resultingConcession,
        batch,
    ] = await Promise.all([
        requireConcedentOrganizationWorkspace(organizationId),
        getConcedentProfileGate(organizationId),
        getProcedureBasicData(procedureId),
        getProcedurePublicationNav(procedureId),
        getProcedureAmendmentView(procedureId),
        getProcedureDecisionsNav(procedureId),
        getProcedureTerminationView(procedureId),
        getProcedureConcessionaireSelectionView(procedureId),
        getProcedureStepCompletion(procedureId),
        getConcessionForProcedure(procedureId),
        getProcedureBatchView(procedureId),
    ]);

    if (!procedure || !stepCompletion) {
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

    const basePath = `/concedent/${organizationId}/procedures/${procedureId}`;

    const stepNav = (
        <ProcedureStepNav
            basePath={basePath}
            concessionaireSelectionDecisions={
                concessionaireSelectionView.decisions
            }
            decisionsNav={
                decisionsNav
                    ? {
                          openingDecisionPath: decisionsNav.hasOpeningDecision
                              ? `${basePath}/opening-decision`
                              : undefined,
                          isRepeat: decisionsNav.isRepeat,
                          amendmentDecisions: decisionsNav.amendmentDecisions,
                          terminationDecisionPath:
                              terminationView.terminationDecisionId
                                  ? `${basePath}/termination-decision`
                                  : undefined,
                      }
                    : undefined
            }
            hasBatch={procedure.batchId !== null}
            isAmendment={amendmentView.kind === "amendment"}
            procedureStatus={procedure.status}
            publicationNavs={publicationNavs}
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
                    isLocked={procedure.isAwaitingEnrichment}
                >
                    <WorkspaceShell
                        header={
                            <ProcedureHeaderBar
                                amendmentView={amendmentView}
                                batchProcedures={batch?.procedures ?? []}
                                concessionName={procedure.concessionName}
                                isAboveEuropeanThreshold={
                                    procedure.isAboveEuropeanThreshold
                                }
                                isAwaitingEnrichment={
                                    procedure.isAwaitingEnrichment
                                }
                                organizationId={organizationId}
                                procedureId={procedure.id}
                                publicationNumber={procedure.publicationNumber}
                                resultingConcession={resultingConcession}
                                status={procedure.status}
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
