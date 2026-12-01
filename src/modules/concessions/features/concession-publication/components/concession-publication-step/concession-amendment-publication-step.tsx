import {
    getTranslator,
    type Keyword,
    str,
} from "@/building-blocks/application/localization";
import { isLotFormConcessionLaw } from "@/building-blocks/domain/concession-law";
import { eformsTedFormKeyPrefix } from "@/building-blocks/publication-forms-shared";
import {
    type PublicationDestination,
    type PublicationFormOutcomeCopy,
    type PublicationOutcomeCopy,
    PublicationOutcomeMessage,
    PublicationStepChecklist,
    type PublicationStepRow,
    toStepOutcome,
} from "@/components/common/publication-step";
import { getConcessionAmendmentView } from "../../../concession/application/get-concession-amendment-view/get-concession-amendment-view";
import { validateConcessionAmendmentForPublishing } from "../../../concession/application/publish-concession-amendment/validate-concession-amendment-for-publishing/validate-concession-amendment-for-publishing";
import type { Concession } from "../../../concession/domain/concession";
import { ConcessionStatus } from "../../../concession/domain/concession-status";
import { concessionPublicationReadOnlyRepository } from "../../infrastructure/concession-publication-read-only-repository";
import { concessionPublicationStepLabels } from "./concession-publication-step-labels";
import { toPublicationFormStepRows } from "./publication-form-step-rows";
import { PublishConcessionAmendmentButton } from "./publish-concession-amendment-button";

interface AmendmentPublicationStepCopy {
    readonly outcome: PublicationOutcomeCopy;
    readonly form: PublicationFormOutcomeCopy;
    readonly formStepTitle: Keyword;
    readonly intro: Keyword;
}

const amendmentPublishing = str.concessions.publication.amendmentPublishing;
const lotFormAmendmentPublishing =
    str.concessions.publication.lotForm.amendmentPublishing;

const noticeAmendmentCopy: AmendmentPublicationStepCopy = {
    outcome: amendmentPublishing,
    form: amendmentPublishing,
    formStepTitle: amendmentPublishing.noticeStep,
    intro: amendmentPublishing.intro,
};

// A ЗПБ/ЗВ amendment is carried by a Формуляр при изменение that is never
// announced, so none of its copy may speak of a notice or of TED.
const lotFormAmendmentCopy: AmendmentPublicationStepCopy = {
    outcome: {
        awaitingTitle: amendmentPublishing.awaitingTitle,
        awaitingTedDescription: lotFormAmendmentPublishing.awaitingDescription,
        awaitingRegistryDescription:
            lotFormAmendmentPublishing.awaitingDescription,
        publishedTitle: amendmentPublishing.publishedTitle,
        publishedTedDescription:
            lotFormAmendmentPublishing.publishedDescription,
        publishedRegistryDescription:
            lotFormAmendmentPublishing.publishedDescription,
    },
    form: lotFormAmendmentPublishing,
    formStepTitle: str.concessions.publication.formNames.lotFormAmendment,
    intro: lotFormAmendmentPublishing.intro,
};

// Which publisher the notice reaches is its own form key to answer. The law
// and threshold cannot: under ЗК above the threshold the amendment's ground
// routes to either TED's contract-modification notice or the national form the
// registry itself publishes, so they would name TED for a notice TED never sees.
async function isAmendmentNoticePublishedByTed(
    concessionId: string,
): Promise<boolean> {
    const notice =
        await concessionPublicationReadOnlyRepository.findAmendmentNoticeByConcessionId(
            concessionId,
        );

    return notice?.formKey.startsWith(eformsTedFormKeyPrefix) ?? false;
}

// A Формуляр при изменение is never announced, so it has no publisher to name.
function toAmendmentDestination(
    isLotForm: boolean,
    isPublishedByTed: boolean,
): PublicationDestination | null {
    if (isLotForm) {
        return null;
    }

    return isPublishedByTed ? "ted" : "registry";
}

// The amendment's publish step: the same checklist the initial publish uses, over
// the amendment's own three gates — its basic data, its amendment notice, and the
// documents the amendment itself requires (the допълнително споразумение and the
// решение), which stand in for the award notice's per-law required set.
export async function ConcessionAmendmentPublicationStep({
    organizationId,
    concession,
}: {
    readonly organizationId: string;
    readonly concession: Concession;
}) {
    const isLotForm = isLotFormConcessionLaw(concession.law);
    const copy = isLotForm ? lotFormAmendmentCopy : noticeAmendmentCopy;

    if (concession.status !== ConcessionStatus.Draft) {
        const isPublishedByTed = await isAmendmentNoticePublishedByTed(
            concession.id,
        );

        return (
            <PublicationOutcomeMessage
                copy={copy.outcome}
                isAwaitingPublisher={
                    concession.status === ConcessionStatus.PendingPublication
                }
                isPublishedByTed={isPublishedByTed}
            />
        );
    }

    const [t, validation, isPublishedByTed, amendmentView] = await Promise.all([
        getTranslator(),
        validateConcessionAmendmentForPublishing(concession),
        isAmendmentNoticePublishedByTed(concession.id),
        getConcessionAmendmentView(concession.id),
    ]);
    const destination = toAmendmentDestination(isLotForm, isPublishedByTed);

    const basePath = `/concedent/${organizationId}/concessions/${concession.id}`;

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
        // A notice not certified yet carries the button that certifies it —
        // the one case the operator can resolve from this page instead of
        // opening the form.
        ...toPublicationFormStepRows({
            result: validation.publicationForm,
            titleKeyword: copy.formStepTitle,
            href: `${basePath}/publication-form`,
            copy: copy.form,
            isLotForm,
            t,
        }),
    ];

    return (
        <PublicationStepChecklist introKeyword={copy.intro} rows={rows}>
            <PublishConcessionAmendmentButton
                canPublish={validation.isValid}
                concessionId={concession.id}
                destination={destination}
                isEnrichmentWorkingCopy={
                    amendmentView.kind === "amendment" &&
                    amendmentView.isEnrichmentWorkingCopy
                }
                isLotForm={isLotForm}
                organizationId={organizationId}
            />
        </PublicationStepChecklist>
    );
}
