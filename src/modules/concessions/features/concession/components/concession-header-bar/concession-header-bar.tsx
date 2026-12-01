import { str } from "@/building-blocks/application/localization";
import { isLotFormConcessionLaw } from "@/building-blocks/domain/concession-law";
import { AwaitingEnrichmentBadge } from "@/components/common/awaiting-enrichment-badge";
import { ConcessionStatusBadge } from "@/components/common/concession-status-badge";
import { MigratedRecordEnrichmentBanner } from "@/components/common/migrated-record-enrichment-banner";
import { NkrBreadcrumb } from "@/components/page/nkr-breadcrumb";
import type { ConcessionAmendmentView } from "../../application/get-concession-amendment-view/get-concession-amendment-view";
import { ConcessionStatus } from "../../domain/concession-status";
import type { ConcessionDetailView } from "../../infrastructure/models/concession-read-models";
import { ConcessionAmendmentActions } from "../amendment/concession-amendment-actions";
import { ConcessionAmendmentBanner } from "../amendment/concession-amendment-banner";
import { DeleteConcessionButton } from "../amendment/delete-concession-button";
import {
    ConcessionLawBadge,
    ConcessionPublicationNumberBadge,
    ConcessionThresholdBadge,
} from "../concession-badges/concession-badges";
import { ConcessionFromProcedureNotice } from "../concession-from-procedure-notice/concession-from-procedure-notice";
import { WorkingCopyEnrichmentBanner } from "./working-copy-enrichment-banner";

function EnrichmentBanner({
    concession,
    organizationId,
    amendmentView,
}: {
    readonly concession: ConcessionDetailView;
    readonly organizationId: string;
    readonly amendmentView: ConcessionAmendmentView;
}) {
    if (!concession.isAwaitingEnrichment) {
        return null;
    }

    if (!concession.isEnrichedThroughWorkingCopy) {
        return (
            <MigratedRecordEnrichmentBanner
                basicDataHref={`/concedent/${organizationId}/concessions/${concession.id}`}
            />
        );
    }

    const workingCopyId =
        amendmentView.kind === "original"
            ? amendmentView.existingAmendmentId
            : null;

    return (
        <WorkingCopyEnrichmentBanner
            workingCopyHref={
                workingCopyId === null
                    ? null
                    : `/concedent/${organizationId}/concessions/${workingCopyId}`
            }
        />
    );
}

export function ConcessionHeaderBar({
    concession,
    organizationId,
    amendmentView,
}: {
    readonly concession: ConcessionDetailView;
    readonly organizationId: string;
    readonly amendmentView: ConcessionAmendmentView;
}) {
    // Deletable exactly where `Concession.ensureDeletable` agrees: still a
    // draft, never an amendment (which is discarded instead, through its own
    // flow), never one a completed procedure produced. The Server Action
    // re-checks the same rule regardless of what this gate renders.
    const canDelete =
        concession.status === ConcessionStatus.Draft &&
        concession.procedureId === null &&
        amendmentView.kind !== "amendment";

    return (
        <div className="flex flex-col gap-4">
            <div className="flex flex-wrap md:flex-nowrap items-center justify-between gap-x-4 gap-y-2">
                <div className="flex flex-col gap-1">
                    <NkrBreadcrumb
                        boldCurrent
                        items={[
                            {
                                label: str.concessions.myConcessions.title,
                                href: `/concedent/${organizationId}/concessions`,
                            },
                            { text: concession.concessionName },
                        ]}
                    />
                    <div className="flex flex-wrap items-center gap-2 ps-8">
                        {concession.publicationNumber && (
                            <ConcessionPublicationNumberBadge
                                publicationNumber={concession.publicationNumber}
                            />
                        )}
                        <ConcessionLawBadge
                            law={concession.law}
                            origin={concession.origin}
                        />
                        <ConcessionThresholdBadge
                            isAboveEuropeanThreshold={
                                concession.isAboveEuropeanThreshold
                            }
                        />
                        <ConcessionStatusBadge status={concession.status} />
                        {concession.isAwaitingEnrichment && (
                            <AwaitingEnrichmentBadge />
                        )}
                    </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <ConcessionAmendmentActions
                        organizationId={organizationId}
                        view={amendmentView}
                    />
                    {canDelete && (
                        <DeleteConcessionButton
                            concessionId={concession.id}
                            organizationId={organizationId}
                        />
                    )}
                </div>
            </div>
            <EnrichmentBanner
                amendmentView={amendmentView}
                concession={concession}
                organizationId={organizationId}
            />
            {amendmentView.kind === "amendment" && (
                <ConcessionAmendmentBanner
                    isEnrichmentWorkingCopy={
                        amendmentView.isEnrichmentWorkingCopy
                    }
                    isLotFormConcession={isLotFormConcessionLaw(concession.law)}
                    organizationId={organizationId}
                    originalConcessionId={amendmentView.originalConcessionId}
                />
            )}
            {/* Absent on an amendment: it carries no procedureId of its own, and
                the amendment banner's link back to the original replaces this
                one — the working copy's parent is the concession, not the
                procedure. */}
            {concession.isZkConcession && concession.procedureId && (
                <ConcessionFromProcedureNotice
                    organizationId={organizationId}
                    procedureId={concession.procedureId}
                    procedurePublicationNumber={
                        concession.procedurePublicationNumber
                    }
                />
            )}
        </div>
    );
}
