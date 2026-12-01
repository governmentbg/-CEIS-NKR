import { notFound } from "next/navigation";

import { getTranslator, str } from "@/building-blocks/application/localization";
import {
    ConcessionLaw,
    isLotFormConcessionLaw,
} from "@/building-blocks/domain/concession-law";
import {
    type PublicationDestination,
    type PublicationOutcomeCopy,
    PublicationOutcomeMessage,
    PublicationStepChecklist,
    type PublicationStepRow,
    toStepOutcome,
} from "@/components/common/publication-step";
import { concessionFormsStepKeyword } from "../../../concession";
import { getConcession } from "../../../concession/application/get-concession/get-concession";
import { isConcessionAwaitingProcedureBatchClosing } from "../../../concession/application/is-concession-awaiting-procedure-batch-closing/is-concession-awaiting-procedure-batch-closing";
import { validateConcessionForPublishing } from "../../../concession/application/validate-concession-for-publishing/validate-concession-for-publishing";
import { ConcessionStatus } from "../../../concession/domain/concession-status";
import { getConcessionAwaitingGazetteConfirmation } from "../../application/get-concession-awaiting-gazette-confirmation/get-concession-awaiting-gazette-confirmation";
import { amendmentMergeNoticeQuery } from "./amendment-merge-notice-query";
import { ConcessionAmendmentPublicationStep } from "./concession-amendment-publication-step";
import { concessionPublicationStepLabels } from "./concession-publication-step-labels";
import {
    ConcessionStateGazettePanel,
    type ConcessionStateGazetteTarget,
} from "./concession-state-gazette-panel";
import { toPublicationFormStepRows } from "./publication-form-step-rows";
import { SubmitConcessionForPublicationButton } from "./submit-concession-for-publication-button";

// A ЗПБ/ЗВ Формуляр is finalized inside the registry and never announced, so
// its outcome names neither a notice nor TED.
const lotFormFinalizeOutcomeCopy: PublicationOutcomeCopy = {
    awaitingTitle: str.concessions.publication.finalizeForm.awaitingTitle,
    awaitingTedDescription:
        str.concessions.publication.finalizeForm.awaitingDescription,
    awaitingRegistryDescription:
        str.concessions.publication.finalizeForm.awaitingDescription,
    publishedTitle: str.concessions.publication.finalizeForm.finalizedTitle,
    publishedTedDescription:
        str.concessions.publication.finalizeForm.finalizedDescription,
    publishedRegistryDescription:
        str.concessions.publication.finalizeForm.finalizedDescription,
};

// A finalized Формуляр is never announced, so it has no publisher to name.
function toNoticeDestination(
    isLotForm: boolean,
    isPublishedByTed: boolean,
): PublicationDestination | null {
    if (isLotForm) {
        return null;
    }

    return isPublishedByTed ? "ted" : "registry";
}

export async function ConcessionPublicationStep({
    organizationId,
    concessionId,
}: {
    readonly organizationId: string;
    readonly concessionId: string;
}) {
    const [t, concession] = await Promise.all([
        getTranslator(),
        getConcession(concessionId),
    ]);

    if (concession?.concedentOrganizationId !== organizationId) {
        notFound();
    }

    // A notice nobody will ever report on waits for the officer instead, so it
    // gets the panel that collects the Държавен вестник issue rather than a
    // message telling them to wait for a publisher that does not exist. Checked
    // ahead of the amendment branch because a ЗК amendment's national notice
    // waits for an issue of its own, and the panel that collects it is the same
    // one either way — only the copy and where confirming leads differ.
    const awaitingGazetteConfirmation =
        await getConcessionAwaitingGazetteConfirmation(concession);

    if (awaitingGazetteConfirmation) {
        const target: ConcessionStateGazetteTarget =
            concession.amendmentOfConcessionId === null
                ? { kind: "awardNotice" }
                : {
                      kind: "amendmentNotice",
                      originalConcessionHref: `/concedent/${organizationId}/concessions/${concession.amendmentOfConcessionId}?${amendmentMergeNoticeQuery}`,
                  };

        return (
            <ConcessionStateGazettePanel
                concessionPublicationId={
                    awaitingGazetteConfirmation.concessionPublicationId
                }
                isSubmitted={awaitingGazetteConfirmation.isSubmitted}
                target={target}
            />
        );
    }

    // An amendment publishes its own notice through its own three gates, so the
    // whole step is a different checklist and a different button.
    if (concession.isAmendment) {
        return (
            <ConcessionAmendmentPublicationStep
                concession={concession}
                organizationId={organizationId}
            />
        );
    }

    // Only a ЗК concession above the European threshold is announced on TED;
    // every other case is published with a Bulgarian form inside the registry,
    // so its copy must not name TED as the publisher. isAboveEuropeanThreshold
    // alone would not do: it is null under the special laws.
    const isPublishedByTed =
        concession.law === ConcessionLaw.Zk &&
        concession.isAboveEuropeanThreshold === true;

    // A ЗПБ/ЗВ lot rides an internal-only Формуляр: the step stays «Публикуване»
    // — the lot genuinely goes public — but the form-level copy speaks
    // финализиране (docs/adr/0014-zpb-zv-concession-lot-forms.md).
    // A concession under Приложение № 4 below the threshold finalizes its
    // Формуляр alone, exactly as a ЗПБ/ЗВ lot does; above it, the TED notice
    // publishes beside the Формуляр and the step speaks публикуване
    // (docs/adr/0023-zk-annex4-exception-concessions.md).
    const isLotForm =
        isLotFormConcessionLaw(concession.law) ||
        (concession.isAnnex4Exception && !isPublishedByTed);

    if (concession.status !== ConcessionStatus.Draft) {
        return (
            <PublicationOutcomeMessage
                copy={
                    isLotFormConcessionLaw(concession.law)
                        ? lotFormFinalizeOutcomeCopy
                        : str.concessions.publication.publishing
                }
                isAwaitingPublisher={
                    concession.status === ConcessionStatus.PendingPublication
                }
                isPublishedByTed={isPublishedByTed}
            />
        );
    }

    const [validation, isProcedureBatchOpen] = await Promise.all([
        validateConcessionForPublishing(concession),
        isConcessionAwaitingProcedureBatchClosing(concession),
    ]);
    const basePath = `/concedent/${organizationId}/concessions/${concessionId}`;
    const destination = toNoticeDestination(isLotForm, isPublishedByTed);
    const procedureBatchHref =
        concession.procedureId === null
            ? null
            : `/concedent/${organizationId}/procedures/${concession.procedureId}/batch`;

    const rows: readonly PublicationStepRow[] = [
        {
            titleKeyword: str.concessions.detail.nav.basic,
            href: basePath,
            ...toStepOutcome(
                validation.concession,
                concessionPublicationStepLabels,
                t,
            ),
        },
        {
            titleKeyword: str.concessions.detail.nav.documents,
            href: `${basePath}/documents`,
            ...toStepOutcome(
                validation.documents,
                concessionPublicationStepLabels,
                t,
            ),
        },
        // A form not certified yet carries the button that certifies it — the
        // one case the operator can resolve from this page instead of opening
        // the form.
        ...toPublicationFormStepRows({
            result: validation.publicationForm,
            titleKeyword: concessionFormsStepKeyword(
                concession.law,
                concession.origin,
            ),
            href: `${basePath}/publication-form`,
            copy: isLotForm
                ? str.concessions.publication.finalizeForm
                : str.concessions.publication.publishing,
            isLotForm,
            t,
        }),
    ];

    return (
        <PublicationStepChecklist
            introKeyword={
                isLotForm
                    ? str.concessions.publication.finalizeForm.intro
                    : str.concessions.publication.publishing.intro
            }
            rows={rows}
        >
            <SubmitConcessionForPublicationButton
                canPublish={validation.isValid}
                concessionId={concessionId}
                destination={destination}
                isFinalize={isLotForm}
                isProcedureBatchOpen={isProcedureBatchOpen}
                procedureBatchHref={procedureBatchHref}
            />
        </PublicationStepChecklist>
    );
}
