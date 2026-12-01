import "server-only";

import { type Keyword, str } from "@/building-blocks/application/localization";
import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import type { ConcessionNoticeRegime } from "@/building-blocks/domain/concession-notice-regime";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import {
    PublicationFormStatus,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import { getProcedureAwardNoticeSource } from "@/modules/procedures/contract";
import { type Concession, getConcession } from "../../../concession";
import { ConcessionStatus } from "../../../concession/domain/concession-status";
import { ConcessionPublicationKind } from "../../domain/concession-publication-kind";
import type { ConcessionPublicationListRow } from "../../infrastructure/concession-publication-read-only-repository";
import { concessionPublicationFormTitleKeyword } from "../concession-publication-form-title-keyword";
import {
    type ConcessionPublicationFormAvailability,
    resolveConcessionPublicationForm,
} from "../resolve-concession-publication-form/resolve-concession-publication-form";
import { resolveConcessionPublicationLinks } from "../resolve-concession-publication-links";

export interface ConcessionPublicationStateGazetteIssue {
    readonly issueNumber: string;
    readonly issueDate: Date;
}

// The statuses a drafted award notice can still be given up in: nothing in
// either has reached a publisher or the Държавен вестник.
const deletableAwardNoticeStatuses: ReadonlySet<PublicationFormStatus> =
    new Set([PublicationFormStatus.Draft, PublicationFormStatus.ReadyToSubmit]);

export interface ConcessionPublicationListItem {
    readonly concessionPublicationId: string;
    readonly kind: ConcessionPublicationKind;
    readonly formKey: string;
    readonly formTitleKeyword: Keyword;
    // The form's own status rather than the link row's mirrored copy: the mirror
    // is written by the publication-form-status-changed handler, which arrives
    // with the publish path, so the form is the only source that is live today.
    readonly status: PublicationFormStatus | null;
    readonly firstSectionId: string | null;
    // When this publication went public; null until it did. Shown on the card so
    // the date an amendment notice names for the publication it amends can be
    // found on that publication's own card.
    readonly publishedAt: Date | null;
    // Which publication an amendment notice follows, and when that publication
    // went public. Null on an award notice, and on an amendment notice whose
    // predecessor is not published yet.
    readonly correctsPublicationId: string | null;
    readonly correctedPublicationPublishedAt: Date | null;
    // The Държавен вестник issue the officer confirmed for a below-threshold ЗК
    // notice. The publish step that collected it is hidden once the concession
    // opens, so this list is where the issue stays visible afterwards.
    readonly stateGazetteIssue: ConcessionPublicationStateGazetteIssue | null;
    // The published notice's own number: a provider's reference, or, for a
    // Bulgarian notice no provider will ever number, the register's own minted
    // placeholder. What an officer preparing a later amendment copies into its
    // §5.2/§6.2 by hand
    // (docs/adr/0013-concession-amendment-publication-forms.md). Null until the
    // notice is published.
    readonly publicationNumber: string | null;
    // Whether this row may be given up by its author: an amendment's own drafted
    // notice, whose ground freezes with the notice and picks its form, or a
    // concession's own award notice while none of its set has left for a
    // publisher, whose form key fixes the regime and locks the Annex 4 subject.
    // False on the original's published history and once a form of the set is
    // in flight (docs/adr/0013-concession-amendment-publication-forms.md,
    // docs/adr/0032-zk-light-regime-social-services-notices.md).
    readonly isDeletable: boolean;
    readonly isMigrated: boolean;
    readonly hasDocument: boolean;
}

export interface ConcessionPublicationListView {
    readonly concession: Pick<
        Concession,
        | "id"
        | "concedentOrganizationId"
        | "concessionName"
        | "status"
        | "law"
        | "isMigrated"
    >;
    readonly isAmendment: boolean;
    readonly publications: readonly ConcessionPublicationListItem[];
    // What the create affordance may offer: the award set on a real concession,
    // the amendment set on an amendment.
    readonly formAvailability: ConcessionPublicationFormAvailability;
    // The regime the procedure's published opening notice was announced under,
    // read only where the award notice's routing asks the officer for one, so
    // the dialog opens on the consistent chain by default. Null for a
    // concession under Приложение № 4, which has no opening notice, and for a
    // national one, which has no regime.
    readonly openingNoticeRegime: ConcessionNoticeRegime | null;
    // Whether the create affordance shows: some form of the required set has no
    // row yet. A concession under Приложение № 4 above the threshold needs two
    // rows, so one existing row does not close the affordance
    // (docs/adr/0023-zk-annex4-exception-concessions.md). An award notice is
    // minted only while the concession is a draft: a concession migrated open
    // without one was published only in TED by the previous registry and never
    // gains one (docs/adr/migration/migration-0007-legacy-concessions-migration.md).
    readonly canCreateNotice: boolean;
}

// Lists the publications shown on a concession's publication-form page. An
// amendment reads the original's notice history through the amendment
// self-relation and appends the notice it owns until apply-back. The award notice
// comes first, then amendment notices in creation order.
export async function getConcessionPublicationList(
    concessionId: string,
): Promise<Result<ConcessionPublicationListView>> {
    const concession = await getConcession(concessionId);

    if (!concession) {
        return failure({
            kind: failureKind.notFound,
            messageKeyword: str.concessions.errors.notFound,
        });
    }

    const [{ owningLinks, ownLinks, links }, formAvailability] =
        await Promise.all([
            resolveConcessionPublicationLinks(concession),
            resolveConcessionPublicationForm(
                concession,
                concession.isAmendment
                    ? ConcessionPublicationKind.AmendmentNotice
                    : ConcessionPublicationKind.AwardNotice,
            ),
        ]);
    const ownLinkIds = new Set(ownLinks.map((link) => link.id));
    const [listed, openingNoticeRegime] = await Promise.all([
        Promise.all(
            links.map((link) =>
                toListItem(link, links, ownLinkIds, {
                    isAmendment: concession.isAmendment,
                    isZkConcession: concession.law === ConcessionLaw.Zk,
                }),
            ),
        ),
        formAvailability.kind === "requiresRegimeChoice"
            ? resolveOpeningNoticeRegime(concession)
            : null,
    ]);
    // A drafted set is deleted as a whole, so a row is offered for deletion
    // only while every row of its set still may be.
    const isOwnSetDeletable = listed
        .filter((item) =>
            concession.isAmendment
                ? ownLinkIds.has(item.concessionPublicationId)
                : item.kind === ConcessionPublicationKind.AwardNotice,
        )
        .every((item) => item.isDeletable);
    const publications = listed.map((item) => ({
        ...item,
        isDeletable: item.isDeletable && isOwnSetDeletable,
    }));

    return success({
        concession: {
            id: concession.id,
            concedentOrganizationId: concession.concedentOrganizationId,
            concessionName: concession.concessionName,
            status: concession.status,
            law: concession.law,
            isMigrated: concession.isMigrated,
        },
        isAmendment: concession.isAmendment,
        publications,
        formAvailability,
        openingNoticeRegime,
        canCreateNotice:
            (concession.isAmendment ||
                concession.status === ConcessionStatus.Draft) &&
            hasMissingForm(
                formAvailability,
                concession.isAmendment
                    ? ownLinks.filter(
                          (link) =>
                              link.kind ===
                              ConcessionPublicationKind.AmendmentNotice,
                      )
                    : owningLinks.filter(
                          (link) =>
                              link.kind ===
                              ConcessionPublicationKind.AwardNotice,
                      ),
            ),
    });
}

// Measured against the required set wherever the routing names one; where it
// cannot yet — a ground or a regime still to choose, a form not advertised —
// the affordance shows only while nothing has been minted, as it always has.
function hasMissingForm(
    formAvailability: ConcessionPublicationFormAvailability,
    ownRows: readonly ConcessionPublicationListRow[],
): boolean {
    if (formAvailability.kind !== "available") {
        return ownRows.length === 0;
    }

    const existingFormKeys = new Set(ownRows.map((row) => row.formKey));

    return formAvailability.formKeys.some(
        (formKey) => !existingFormKeys.has(formKey),
    );
}

// The regime of the opening notice behind a procedure-born concession, read
// through the procedures contract where the concession's own subject leaves
// the award notice's regime to the officer.
async function resolveOpeningNoticeRegime(
    concession: Concession,
): Promise<ConcessionNoticeRegime | null> {
    if (concession.procedureId === null) {
        return null;
    }

    const source = await getProcedureAwardNoticeSource(concession.procedureId);

    return source?.openingNoticeRegime ?? null;
}

interface DeletableRowContext {
    readonly isAmendment: boolean;
    readonly isZkConcession: boolean;
}

function isDeletableRow(
    link: ConcessionPublicationListRow,
    status: PublicationFormStatus,
    ownLinkIds: ReadonlySet<string>,
    { isAmendment, isZkConcession }: DeletableRowContext,
): boolean {
    if (isAmendment) {
        return (
            ownLinkIds.has(link.id) &&
            link.kind === ConcessionPublicationKind.AmendmentNotice &&
            status === PublicationFormStatus.Draft
        );
    }

    return (
        isZkConcession &&
        link.kind === ConcessionPublicationKind.AwardNotice &&
        deletableAwardNoticeStatuses.has(status)
    );
}

async function toListItem(
    link: ConcessionPublicationListRow,
    links: readonly ConcessionPublicationListRow[],
    ownLinkIds: ReadonlySet<string>,
    context: DeletableRowContext,
): Promise<ConcessionPublicationListItem> {
    const outline = await publicationFormService.getFormOutline(
        link.publicationFormId,
    );
    const correctedPublicationPublishedAt =
        links.find((candidate) => candidate.id === link.correctsPublicationId)
            ?.publishedAt ?? null;
    const stateGazetteIssue = toStateGazetteIssue(link);

    if (!outline.isSuccess) {
        return {
            concessionPublicationId: link.id,
            kind: link.kind,
            formKey: link.formKey,
            formTitleKeyword: concessionPublicationFormTitleKeyword(
                link.formKey,
                link.kind,
            ),
            status: null,
            firstSectionId: null,
            publishedAt: link.publishedAt,
            correctsPublicationId: link.correctsPublicationId,
            correctedPublicationPublishedAt,
            stateGazetteIssue,
            publicationNumber: link.publicationNumber,
            isDeletable: false,
            isMigrated: false,
            hasDocument: false,
        };
    }

    return {
        concessionPublicationId: link.id,
        kind: link.kind,
        formKey: outline.value.formKey,
        formTitleKeyword: concessionPublicationFormTitleKeyword(
            outline.value.formKey,
            link.kind,
        ),
        status: outline.value.status,
        firstSectionId: outline.value.sections[0]?.id ?? null,
        publishedAt: link.publishedAt,
        correctsPublicationId: link.correctsPublicationId,
        correctedPublicationPublishedAt,
        stateGazetteIssue,
        publicationNumber: link.publicationNumber,
        isDeletable: isDeletableRow(
            link,
            outline.value.status,
            ownLinkIds,
            context,
        ),
        isMigrated: outline.value.isMigrated,
        hasDocument: outline.value.hasExportedDocument,
    };
}

// The entity records the number and the date together, so a row carries either
// both or neither; a row with only one is not an issue anyone confirmed.
function toStateGazetteIssue(
    link: ConcessionPublicationListRow,
): ConcessionPublicationStateGazetteIssue | null {
    if (
        link.stateGazetteIssueNumber === null ||
        link.stateGazetteIssueDate === null
    ) {
        return null;
    }

    return {
        issueNumber: link.stateGazetteIssueNumber,
        issueDate: link.stateGazetteIssueDate,
    };
}
