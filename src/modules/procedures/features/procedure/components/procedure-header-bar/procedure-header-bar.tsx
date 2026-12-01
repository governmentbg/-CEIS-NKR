import { str } from "@/building-blocks/application/localization";
import { AwaitingEnrichmentBadge } from "@/components/common/awaiting-enrichment-badge";
import { MigratedRecordEnrichmentBanner } from "@/components/common/migrated-record-enrichment-banner";
import { ProcedureBatchTimelineBadge } from "@/components/common/procedure-batch-timeline-badge";
import { ProcedureStatusBadge } from "@/components/common/procedure-status-badge";
import { NkrBreadcrumb } from "@/components/page/nkr-breadcrumb";
import type { ProcedureAmendmentView } from "../../application/get-procedure-amendment-view/get-procedure-amendment-view";
import { ProcedureStatus } from "../../domain/procedure-status";
import type { ProcedureBatchTimelineRow } from "../../infrastructure/models/procedure-read-models";
import { DeleteProcedureButton } from "../amendment/delete-procedure-button";
import { ProcedureAmendmentActions } from "../amendment/procedure-amendment-actions";
import {
    ProcedureAmendmentBanner,
    ProcedureExistingAmendmentBanner,
} from "../amendment/procedure-amendment-banner";
import {
    ProcedurePublicationNumberBadge,
    ProcedureThresholdBadge,
} from "../procedure-badges/procedure-badges";
import { toWorkspaceBatchTimelineEntries } from "../procedure-batch/procedure-batch-timeline-entries";
import { ProcedureResultingConcessionNotice } from "../procedure-resulting-concession-notice/procedure-resulting-concession-notice";

// Structural, not the concessions module's DTO: the concession this procedure
// produced is resolved outside the modules and handed in, so the header stays a
// presentational component and procedures keeps no edge to concessions.
type ResultingConcession = {
    readonly id: string;
    readonly publicationNumber: string | null;
};

export function ProcedureHeaderBar({
    organizationId,
    procedureId,
    concessionName,
    status,
    publicationNumber,
    batchProcedures,
    isAboveEuropeanThreshold,
    isAwaitingEnrichment,
    amendmentView,
    resultingConcession,
}: {
    readonly organizationId: string;
    readonly procedureId: string;
    readonly concessionName: string;
    readonly status: ProcedureStatus;
    readonly publicationNumber: string | null;
    readonly batchProcedures: readonly ProcedureBatchTimelineRow[];
    readonly isAboveEuropeanThreshold: boolean;
    readonly isAwaitingEnrichment: boolean;
    readonly amendmentView: ProcedureAmendmentView;
    readonly resultingConcession: ResultingConcession | null;
}) {
    // Deletable exactly where `Procedure.ensureDeletable` agrees: still a
    // draft, never an amendment (which is discarded instead, through its own
    // flow; a repeat draft is a plain draft as far as this is concerned). The
    // Server Action re-checks the same rule regardless of what this gate
    // renders.
    const canDelete =
        status === ProcedureStatus.Draft && amendmentView.kind !== "amendment";

    return (
        <div className="flex flex-col gap-4">
            <div className="flex flex-wrap md:flex-nowrap items-center justify-between gap-x-4 gap-y-2">
                <div className="flex flex-col gap-1">
                    <NkrBreadcrumb
                        boldCurrent
                        items={[
                            {
                                label: str.procedures.myProcedures.title,
                                href: `/concedent/${organizationId}/procedures`,
                            },
                            { text: concessionName },
                        ]}
                    />
                    <div className="flex flex-wrap items-center gap-2 ps-8">
                        {publicationNumber && (
                            <ProcedurePublicationNumberBadge
                                publicationNumber={publicationNumber}
                            />
                        )}
                        <ProcedureBatchTimelineBadge
                            currentProcedureId={procedureId}
                            entries={toWorkspaceBatchTimelineEntries(
                                organizationId,
                                batchProcedures,
                            )}
                        />
                        <ProcedureThresholdBadge
                            isAboveEuropeanThreshold={isAboveEuropeanThreshold}
                        />
                        <ProcedureStatusBadge status={status} />
                        {isAwaitingEnrichment && <AwaitingEnrichmentBadge />}
                    </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <ProcedureAmendmentActions
                        organizationId={organizationId}
                        view={amendmentView}
                    />
                    {canDelete && (
                        <DeleteProcedureButton
                            organizationId={organizationId}
                            procedureId={procedureId}
                        />
                    )}
                </div>
            </div>
            {isAwaitingEnrichment && (
                <MigratedRecordEnrichmentBanner
                    basicDataHref={`/concedent/${organizationId}/procedures/${procedureId}`}
                />
            )}
            {resultingConcession && (
                <ProcedureResultingConcessionNotice
                    concessionId={resultingConcession.id}
                    concessionPublicationNumber={
                        resultingConcession.publicationNumber
                    }
                    organizationId={organizationId}
                />
            )}
            {amendmentView.kind === "amendment" && (
                <ProcedureAmendmentBanner
                    organizationId={organizationId}
                    originalProcedureId={amendmentView.originalProcedureId}
                />
            )}
            {amendmentView.kind === "original" &&
                amendmentView.existingAmendmentId !== null &&
                !amendmentView.existingAmendmentIsPendingPublication && (
                    <ProcedureExistingAmendmentBanner
                        amendmentId={amendmentView.existingAmendmentId}
                        organizationId={organizationId}
                    />
                )}
        </div>
    );
}
