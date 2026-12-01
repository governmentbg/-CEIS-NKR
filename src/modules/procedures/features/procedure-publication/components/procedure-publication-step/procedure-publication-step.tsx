import { notFound } from "next/navigation";

import { getTranslator, str } from "@/building-blocks/application/localization";
import {
    BgPublicationFormKey,
    eformsTedFormKeyPrefix,
} from "@/building-blocks/publication-forms-shared";
import {
    type PublicationDestination,
    type PublicationOutcomeCopy,
    PublicationOutcomeMessage,
    PublicationStepChecklist,
    type PublicationStepRow,
    toPublicationFormOutcome,
    toStepOutcome,
} from "@/components/common/publication-step";
import { getProcedure } from "../../../procedure/application/get-procedure/get-procedure";
import { validateProcedureForPublishing } from "../../../procedure/application/validate-procedure-for-publishing/validate-procedure-for-publishing";
import type { Procedure } from "../../../procedure/domain/procedure";
import { ProcedureStatus } from "../../../procedure/domain/procedure-status";
import { getProcedureAwaitingGazetteConfirmation } from "../../application/get-procedure-awaiting-gazette-confirmation/get-procedure-awaiting-gazette-confirmation";
import { ProcedurePublicationKind } from "../../domain/procedure-publication-kind";
import { procedurePublicationReadOnlyRepository } from "../../infrastructure/procedure-publication-read-only-repository";
import { amendmentMergeNoticeQuery } from "./amendment-merge-notice-query";
import { ProcedureAmendmentPublicationStep } from "./procedure-amendment-publication-step";
import { procedurePublicationStepLabels } from "./procedure-publication-step-labels";
import {
    ProcedureStateGazettePanel,
    type ProcedureStateGazetteTarget,
} from "./procedure-state-gazette-panel";
import { PublishProcedureButton } from "./publish-procedure-button";
import { ValidatePublicationFormButton } from "./validate-publication-form-button";

// The registry copy names the notice it publishes, and the repeat procedure
// notice is not the concession notice the default copy names.
function toPublishingOutcomeCopy(
    formKey: string | null,
): PublicationOutcomeCopy {
    const copy = str.procedures.publication.publishing;

    if (formKey !== BgPublicationFormKey.RepeatProcedureNotice) {
        return copy;
    }

    return {
        ...copy,
        awaitingRegistryDescription:
            copy.awaitingRepeatNoticeRegistryDescription,
        publishedRegistryDescription:
            copy.publishedRepeatNoticeRegistryDescription,
    };
}

// Which publisher the notice reaches is its own form key to answer. Before the
// notice exists the answer follows the routing that will mint it: a repeat is
// always announced on the national repeat notice, so only a first procedure
// above the threshold reaches TED (docs/adr/0033-repeat-procedure-notice.md).
function isOpeningNoticePublishedByTed(
    procedure: Procedure,
    formKey: string | null,
): boolean {
    return (
        formKey?.startsWith(eformsTedFormKeyPrefix) ??
        (!procedure.isRepeat && procedure.isAboveEuropeanThreshold)
    );
}

function findOpeningNotice(procedureId: string) {
    return procedurePublicationReadOnlyRepository.findByProcedureIdAndKind(
        procedureId,
        ProcedurePublicationKind.ConcessionNotice,
    );
}

// The publish step for both procedure kinds: an amendment publishes its
// corrigendum through its own variant, everything else publishes its notice
// here. Branching on the procedure this component already loads keeps the route
// a plain wrapper and avoids a second amendment-context read.
export async function ProcedurePublicationStep({
    organizationId,
    procedureId,
}: {
    readonly organizationId: string;
    readonly procedureId: string;
}) {
    const [t, procedure] = await Promise.all([
        getTranslator(),
        getProcedure(procedureId),
    ]);

    if (procedure?.concedentOrganizationId !== organizationId) {
        notFound();
    }

    // A publication nobody will ever report on waits for the officer instead, so
    // it gets the panel that collects the Държавен вестник issue rather than a
    // message telling them to wait for a publisher that does not exist. Checked
    // ahead of the amendment branch because a corrigendum of the national notice
    // waits for an issue of its own, and the panel that collects it is the same
    // one either way — only the copy differs.
    const awaitingGazetteConfirmation =
        await getProcedureAwaitingGazetteConfirmation(procedure);

    if (awaitingGazetteConfirmation) {
        // An amendment always has an original — `isAmendment` is that id being
        // set — so the two cannot disagree here; reading the id is what tells
        // the panel which of the two it is.
        const target: ProcedureStateGazetteTarget =
            procedure.amendmentOfProcedureId === null
                ? { kind: "notice" }
                : {
                      kind: "corrigendum",
                      originalProcedureHref: `/concedent/${organizationId}/procedures/${procedure.amendmentOfProcedureId}?${amendmentMergeNoticeQuery}`,
                  };

        return (
            <ProcedureStateGazettePanel
                isSubmitted={awaitingGazetteConfirmation.isSubmitted}
                procedurePublicationId={
                    awaitingGazetteConfirmation.procedurePublicationId
                }
                target={target}
            />
        );
    }

    if (procedure.isAmendment) {
        return (
            <ProcedureAmendmentPublicationStep
                organizationId={organizationId}
                procedure={procedure}
            />
        );
    }

    if (procedure.status !== ProcedureStatus.Draft) {
        const openingNotice = await findOpeningNotice(procedure.id);
        const formKey = openingNotice?.formKey ?? null;

        return (
            <PublicationOutcomeMessage
                copy={toPublishingOutcomeCopy(formKey)}
                isAwaitingPublisher={
                    procedure.status === ProcedureStatus.PendingPublication
                }
                isPublishedByTed={isOpeningNoticePublishedByTed(
                    procedure,
                    formKey,
                )}
            />
        );
    }

    const [validation, openingNotice] = await Promise.all([
        validateProcedureForPublishing(procedure),
        findOpeningNotice(procedure.id),
    ]);
    const destination: PublicationDestination = isOpeningNoticePublishedByTed(
        procedure,
        openingNotice?.formKey ?? null,
    )
        ? "ted"
        : "registry";
    const basePath = `/concedent/${organizationId}/procedures/${procedureId}`;
    // The notice exists but has not been certified yet — the one case the
    // operator can resolve from this page instead of opening the form.
    const unvalidatedPublicationId =
        validation.publicationForm.isSuccess &&
        !validation.publicationForm.value.readyToSubmit.isSuccess
            ? validation.publicationForm.value.procedurePublicationId
            : null;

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
            titleKeyword: str.procedures.detail.nav.publicationForm,
            href: `${basePath}/publication-form`,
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
            titleKeyword: procedure.isRepeat
                ? str.procedures.detail.steps.repeatOpeningDecisionTitle
                : str.procedures.detail.nav.openingDecision,
            href: `${basePath}/opening-decision`,
            ...toStepOutcome(
                validation.openingDecision,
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
            introKeyword={str.procedures.publication.publishing.intro}
            rows={rows}
        >
            <PublishProcedureButton
                canPublish={validation.isValid}
                destination={destination}
                procedureId={procedureId}
            />
        </PublicationStepChecklist>
    );
}
