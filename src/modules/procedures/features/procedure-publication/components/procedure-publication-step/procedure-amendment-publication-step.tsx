import { getTranslator, str } from "@/building-blocks/application/localization";
import { eformsTedFormKeyPrefix } from "@/building-blocks/publication-forms-shared";
import {
    type PublicationDestination,
    PublicationOutcomeMessage,
    PublicationStepChecklist,
    type PublicationStepRow,
    toPublicationFormOutcome,
    toStepOutcome,
} from "@/components/common/publication-step";
import { getProcedureDecisionsNav } from "../../../procedure/application/get-procedure-decisions-nav/get-procedure-decisions-nav";
import { validateAmendmentForPublishing } from "../../../procedure/application/publish-procedure-amendment/validate-amendment-for-publishing/validate-amendment-for-publishing";
import type { Procedure } from "../../../procedure/domain/procedure";
import { ProcedureStatus } from "../../../procedure/domain/procedure-status";
import { ProcedurePublicationKind } from "../../domain/procedure-publication-kind";
import { procedurePublicationReadOnlyRepository } from "../../infrastructure/procedure-publication-read-only-repository";
import { procedurePublicationStepLabels } from "./procedure-publication-step-labels";
import { PublishProcedureAmendmentButton } from "./publish-procedure-amendment-button";
import { ValidatePublicationFormButton } from "./validate-publication-form-button";

// The corrigendum reuses the key of the notice it corrects, so the original's
// opening notice answers who publishes it: a repeat above the threshold is
// corrected in the registry, not in TED.
async function isCorrigendumPublishedByTed(
    procedure: Procedure,
): Promise<boolean> {
    const openingNotice =
        await procedurePublicationReadOnlyRepository.findByProcedureIdAndKind(
            procedure.publicationOwningProcedureId,
            ProcedurePublicationKind.ConcessionNotice,
        );

    return (
        openingNotice?.formKey.startsWith(eformsTedFormKeyPrefix) ??
        procedure.isAboveEuropeanThreshold
    );
}

// The amendment's publish step: the same checklist the initial publish uses,
// over the amendment's own preconditions — the corrigendum stands in for the
// concession notice and the amendment decision for the opening decision.
export async function ProcedureAmendmentPublicationStep({
    organizationId,
    procedure,
}: {
    readonly organizationId: string;
    readonly procedure: Procedure;
}) {
    const amendmentPublishing = str.procedures.publication.amendmentPublishing;

    if (procedure.status !== ProcedureStatus.Draft) {
        const isPublishedByTed = await isCorrigendumPublishedByTed(procedure);

        return (
            <PublicationOutcomeMessage
                copy={amendmentPublishing}
                isAwaitingPublisher={
                    procedure.status === ProcedureStatus.PendingPublication
                }
                isPublishedByTed={isPublishedByTed}
            />
        );
    }

    const [t, validation, decisionsNav, isPublishedByTed] = await Promise.all([
        getTranslator(),
        validateAmendmentForPublishing(procedure),
        getProcedureDecisionsNav(procedure.id),
        isCorrigendumPublishedByTed(procedure),
    ]);
    const destination: PublicationDestination = isPublishedByTed
        ? "ted"
        : "registry";

    const basePath = `/concedent/${organizationId}/procedures/${procedure.id}`;
    // The corrigendum exists but has not been certified yet — the one case the
    // operator can resolve from this page instead of opening the form.
    const unvalidatedPublicationId =
        validation.publicationForm.isSuccess &&
        !validation.publicationForm.value.readyToSubmit.isSuccess
            ? validation.publicationForm.value.procedurePublicationId
            : null;
    // The decision this amendment is being prepared under; applied decisions
    // belong to earlier amendments and are not what this step gates on.
    const currentDecision = decisionsNav?.amendmentDecisions.find(
        (decision) => decision.isBeingPrepared,
    );

    const rows: readonly PublicationStepRow[] = [
        {
            titleKeyword: str.procedures.detail.nav.basic,
            href: basePath,
            ...toStepOutcome(
                validation.procedure,
                procedurePublicationStepLabels,
                t,
            ),
        },
        {
            titleKeyword: amendmentPublishing.corrigendumStep,
            href: `${basePath}/publication-form`,
            // The corrigendum's own copy carries no form-state messages: an
            // uncertified notice reads the same whichever notice it is, so the
            // amendment reuses the initial publish step's two.
            ...toPublicationFormOutcome(
                validation.publicationForm,
                procedurePublicationStepLabels,
                str.procedures.publication.publishing,
                t,
            ),
            action: unvalidatedPublicationId ? (
                <ValidatePublicationFormButton
                    procedurePublicationId={unvalidatedPublicationId}
                />
            ) : undefined,
        },
        {
            titleKeyword: str.procedures.detail.steps.amendmentDecisionTitle,
            href: currentDecision
                ? `${basePath}/amendment-decision/${currentDecision.amendmentDecisionId}`
                : `${basePath}/decisions`,
            ...toStepOutcome(
                validation.amendmentDecision,
                procedurePublicationStepLabels,
                t,
            ),
        },
        {
            titleKeyword: str.procedures.detail.nav.documents,
            href: `${basePath}/documents`,
            ...toStepOutcome(
                validation.documents,
                procedurePublicationStepLabels,
                t,
            ),
        },
    ];

    return (
        <PublicationStepChecklist
            introKeyword={amendmentPublishing.intro}
            rows={rows}
        >
            <PublishProcedureAmendmentButton
                canPublish={validation.isValid}
                destination={destination}
                organizationId={organizationId}
                procedureId={procedure.id}
            />
        </PublicationStepChecklist>
    );
}
