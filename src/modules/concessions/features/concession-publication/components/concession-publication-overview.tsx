import { notFound } from "next/navigation";

import {
    getTranslator,
    type Keyword,
    str,
} from "@/building-blocks/application/localization";
import { isLotFormConcessionLaw } from "@/building-blocks/domain/concession-law";
import { isInternalOnlyPublicationFormKey } from "@/building-blocks/publication-forms-shared/domain";
import { publicationFormStatusKeyword } from "@/building-blocks/publication-forms-shared/presentation";
import type { ConcessionPublicationListView } from "../application/get-concession-publication-list/get-concession-publication-list";
import { getConcessionPublicationList } from "../application/get-concession-publication-list/get-concession-publication-list";
import { ConcessionPublicationKind } from "../domain/concession-publication-kind";
import { ConcessionPublicationCard } from "./concession-publication-card";
import { ConcessionWithoutPublication } from "./concession-without-publication";
import { CreateConcessionAmendmentNoticeButton } from "./create-concession-amendment-notice-button";
import { CreateConcessionPublicationButton } from "./create-concession-publication-button";

export async function ConcessionPublicationOverview({
    concessionId,
    organizationId,
}: {
    readonly concessionId: string;
    readonly organizationId: string;
}) {
    const [t, result] = await Promise.all([
        getTranslator(),
        getConcessionPublicationList(concessionId),
    ]);

    if (
        !result.isSuccess ||
        result.value.concession.concedentOrganizationId !== organizationId
    ) {
        notFound();
    }

    const { concession, publications } = result.value;
    const basePath = `/concedent/${organizationId}/concessions/${concessionId}/publication-form`;
    const isLotFormConcession = isLotFormConcessionLaw(concession.law);

    return (
        <div className="flex flex-col gap-4">
            {publications.map((publication) => {
                const isLotForm = isInternalOnlyPublicationFormKey(
                    publication.formKey,
                );

                return (
                    <ConcessionPublicationCard
                        concessionId={concessionId}
                        concessionPublicationId={
                            publication.concessionPublicationId
                        }
                        correctedPublicationPublishedAt={
                            publication.correctedPublicationPublishedAt
                        }
                        formTitleKeyword={publication.formTitleKeyword}
                        hasDocument={publication.hasDocument}
                        href={
                            publication.firstSectionId === null
                                ? null
                                : `${basePath}/${publication.concessionPublicationId}/${publication.firstSectionId}`
                        }
                        isDeletable={publication.isDeletable}
                        isLotForm={isLotForm}
                        isLotFormConcession={isLotFormConcession}
                        isMigrated={publication.isMigrated}
                        key={publication.concessionPublicationId}
                        kind={publication.kind}
                        publicationNumber={publication.publicationNumber}
                        publishedAt={publication.publishedAt}
                        stateGazetteIssue={publication.stateGazetteIssue}
                        status={publication.status}
                        statusKeyword={
                            publication.status === null
                                ? null
                                : publicationFormStatusKeyword(
                                      publication.status,
                                      { isInternalOnly: isLotForm },
                                  )
                        }
                    />
                );
            })}
            <CreateNoticeAffordance
                concessionId={concession.id}
                organizationId={organizationId}
                t={t}
                view={result.value}
            />
        </div>
    );
}

/**
 * The one notice this screen may still mint, or the reason it may not. An
 * amendment is decided by whether it already owns its amendment notice — the list
 * above also carries the original's published history, so an empty list is not
 * the question there; every other concession is decided by whether its single
 * award notice exists yet.
 *
 * In both cases the affordance is withheld unless a provider actually advertises
 * the form the concession routes to: a row created against an unadvertised form
 * could never be filled in or published.
 */
function CreateNoticeAffordance({
    concessionId,
    organizationId,
    view,
    t,
}: {
    readonly concessionId: string;
    readonly organizationId: string;
    readonly view: ConcessionPublicationListView;
    readonly t: (keyword: Keyword) => string;
}) {
    const { canCreateNotice, isAmendment, concession, publications } = view;

    if (!canCreateNotice) {
        const hasAwardNotice = publications.some(
            (publication) =>
                publication.kind === ConcessionPublicationKind.AwardNotice,
        );

        return !isAmendment && concession.isMigrated && !hasAwardNotice ? (
            <ConcessionWithoutPublication
                concessionId={concessionId}
                organizationId={organizationId}
            />
        ) : null;
    }

    const { formAvailability } = view;

    // An internal-only routed key means the affordance mints a Формуляр rather
    // than an обявление, so every wording the buttons and the empty states use
    // switches with it (docs/adr/0014-zpb-zv-concession-lot-forms.md). A set
    // with a second form mints the TED notice beside it and says so
    // (docs/adr/0023-zk-annex4-exception-concessions.md).
    const routedFormKeys = getRoutedFormKeys(formAvailability);
    const isLotForm = routedFormKeys.some(isInternalOnlyPublicationFormKey);
    const withCompanionNotice = routedFormKeys.length > 1;

    if (formAvailability.kind === "available") {
        return isAmendment ? (
            <CreateConcessionAmendmentNoticeButton
                concessionId={concessionId}
                isLotForm={isLotForm}
                organizationId={organizationId}
            />
        ) : (
            <CreateConcessionPublicationButton
                concessionId={concessionId}
                isLotForm={isLotForm}
                organizationId={organizationId}
                withCompanionNotice={withCompanionNotice}
            />
        );
    }

    // The routing has two sets and no answer yet, so the affordance is the same
    // button carrying the dialog that asks the legal ground of the change.
    if (formAvailability.kind === "requiresGroundChoice") {
        return (
            <CreateConcessionAmendmentNoticeButton
                concessionId={concessionId}
                isLotForm={isLotForm}
                requiresGroundChoice
                organizationId={organizationId}
            />
        );
    }

    // The other question: which regime the award notice is announced under,
    // opened on the regime the procedure's opening notice already carried
    // (docs/adr/0032-zk-light-regime-social-services-notices.md).
    if (formAvailability.kind === "requiresRegimeChoice") {
        return (
            <CreateConcessionPublicationButton
                concessionId={concessionId}
                isLotForm={isLotForm}
                organizationId={organizationId}
                preselectedRegime={view.openingNoticeRegime}
                requiresRegimeChoice
                withCompanionNotice={withCompanionNotice}
            />
        );
    }

    const unavailableKeyword =
        formAvailability.kind === "notImplemented"
            ? getNotImplementedKeyword(isAmendment, isLotForm)
            : (formAvailability.messageKeyword as Keyword);

    return (
        <div className="rounded-lg border border-border p-6">
            <p className="text-muted-foreground text-sm">
                {t(unavailableKeyword)}
            </p>
        </div>
    );
}

// The routed keys the affordance's wording is decided by. Where a choice is
// still open, either candidate set says the same about whether a Формуляр is
// in it and whether a companion notice is: the two sets differ only in which
// notice they carry.
function getRoutedFormKeys(
    formAvailability: ConcessionPublicationListView["formAvailability"],
) {
    if (
        formAvailability.kind === "available" ||
        formAvailability.kind === "notImplemented"
    ) {
        return formAvailability.formKeys;
    }

    if (formAvailability.kind === "requiresGroundChoice") {
        return formAvailability.candidateFormKeys.national;
    }

    if (formAvailability.kind === "requiresRegimeChoice") {
        return formAvailability.candidateFormKeys.standard;
    }

    return [];
}

function getNotImplementedKeyword(
    isAmendment: boolean,
    isLotForm: boolean,
): Keyword {
    if (isAmendment) {
        return isLotForm
            ? str.concessions.publication.lotForm.amendmentNotAvailable
            : str.concessions.publication.amendmentNoticeNotAvailable;
    }

    return isLotForm
        ? str.concessions.publication.lotForm.notAvailable
        : str.concessions.publication.formNotAvailable;
}
